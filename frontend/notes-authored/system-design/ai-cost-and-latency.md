---
title: AI Cost and Latency
description: Estimating and controlling the cost and speed of AI features — per-token pricing math with worked examples in rupees, cost per completed task, time to first token and output speed, the levers (model choice, effort, prompt size, caching, output length, batching, routing), per-user quotas and budgets, monitoring, and designing UX around latency.
---

## The idea in one sentence

**Every AI request costs money in proportion to the tokens it reads and writes and takes time mostly in proportion to the tokens it generates — so an AI feature's architecture must be designed around a cost budget and a latency budget, just as a database design is shaped by queries per second and storage.**

## A real-life picture: the taxi meter

A taxi charges for **distance** (like input tokens — what you carry along) and **waiting time** (like output tokens — what is produced, more expensive per unit), plus a **base fare** (fixed overheads). A smart passenger picks the right vehicle for the trip (auto for short rides, a car for the airport), avoids detours, and shares rides when possible. AI cost control is the same: the right model, no unnecessary tokens, and reuse wherever possible.

## Part 1 — Cost

### The basic formula

```text
 cost per request = input_tokens  × input_price_per_token
                  + output_tokens × output_price_per_token
                  − savings from cached input
                  (+ any tool or search fees)
```

Prices are quoted **per million tokens**, and differ hugely between model tiers. Illustrative tiers (check current pricing before any estimate — prices change often):

| Tier | Input ($ / 1M tokens) | Output ($ / 1M tokens) | Typical use |
| --- | --- | --- | --- |
| Small, fast model | ~0.1–1 | ~0.5–5 | Classification, routing, extraction, short answers |
| Mid-tier model | ~2–3 | ~10–15 | Most chat and tutoring |
| Frontier model | ~4–10+ | ~20–50+ | Hard reasoning, complex code, long agentic tasks |

Two facts dominate: output costs several times more than input, and the gap between the cheapest and most expensive tiers is **50–100×**.

### Worked example: an AI tutor for a learning platform

Assumptions: 5,000 active students; each asks 8 questions per day; each request has 4,000 input tokens (instructions, retrieved notes, history) and 400 output tokens. Mid-tier pricing of $2 input and $10 output per million tokens; ₹85 per dollar.

```text
 requests per day     = 5,000 × 8                     = 40,000
 input tokens / day   = 40,000 × 4,000                = 160 M   → 160 × $2  = $320
 output tokens / day  = 40,000 × 400                  = 16 M    →  16 × $10 = $160
 total per day        ≈ $480  ≈ ₹40,800   → ≈ ₹12 lakh per month
 per student per month ≈ ₹245
```

If a course costs ₹15,000 and runs for 4 months, that is ≈₹1,000 of AI cost per student — about 6.5% of revenue. Now apply levers:

| Change | Effect |
| --- | --- |
| Cache the 2,500-token stable prefix (instructions + tools) at ~10% of the input price | Input cost falls by over half |
| Route 60% of simple questions to a small model at ~1/20 of the price | Large drop for most traffic |
| Trim retrieved context from 5 chunks to the 3 best | ~20% fewer input tokens |
| Ask for answers under 200 words | Output tokens fall ~30% |

Together these can cut the bill by **3–5×** — often the difference between a feature that is affordable and one that is not.

### Cost per completed task, not per request

A cheap model that needs three attempts, or an agent that makes 15 calls to finish one job, can cost more than one call to a stronger model. Measure **cost per successful outcome** ("cost per correctly answered doubt", "cost per assignment graded") using evaluation data (Module 12).

### Hidden token multipliers

- **Conversation history** re-sent on every turn: turn 20 includes all previous 19 turns.
- **Retrieved context** larger than needed.
- **Tool definitions** — dozens of tools can add thousands of tokens to every request.
- **Reasoning tokens** on thinking models, billed as output.
- **Agent loops**: each step re-sends the growing context.
- **Retries** after errors and validation failures.
- **Indic languages** using more tokens per word ([tokens and context windows](/notes/system-design/tokens-and-context-windows/)).

### The cost levers, in the order to try them

1. **Remove waste (free)**: trim prompts, drop irrelevant history, shorten tool descriptions, ask for concise outputs, set sensible `max_tokens`.
2. **Prompt caching (free win)**: put stable content first so repeated prefixes are read from cache at a fraction of the price.
3. **Response caching**: identical or near-identical questions ("What is a CDN?") can reuse a stored answer — exact-match caching, or semantic caching by embedding similarity (Module 12).
4. **Batch processing**: non-urgent bulk work (summarising 2,000 lecture transcripts overnight, generating practice questions) through providers' **batch APIs**, typically at around half price.
5. **Lower reasoning effort** where quality holds — many tasks do not need deep thinking.
6. **Model routing**: a small model for simple or classifiable requests, a stronger one only when needed ([model APIs](/notes/system-design/model-apis/)).
7. **Self-hosting** small open-weight models for very high, steady volumes — only if the numbers (GPUs, people, utilisation) clearly favour it.

Change one lever at a time and **measure quality with an evaluation set**, so cost savings do not silently reduce answer quality.

### Budgets, quotas and guardrails

Unbounded AI usage can produce a shocking bill from one bug, one abusive user or one runaway agent loop.

- **Per-user quotas**: for example 30 tutor questions per student per day, enforced with a token bucket ([rate limiting](/notes/system-design/rate-limiting/)); count tokens or cost, not just requests.
- **Per-feature and per-tenant budgets** with alerts at 50%, 80% and 100%.
- **Hard caps on agent loops**: a maximum number of steps and tokens per task.
- **Provider-side spend limits** where available, as a last line of defence.
- **Degrade gracefully** when a budget is reached: switch to a cheaper model, shorter answers, or "you've used today's AI questions — they reset at midnight".

```python
from dataclasses import dataclass

PRICE_PER_MILLION = {                 # keep prices in configuration; update when providers change them
    "small": {"input": 0.10, "output": 0.50},
    "standard": {"input": 2.00, "output": 10.00},
}


@dataclass
class Usage:
    model_tier: str
    input_tokens: int                 # uncached input tokens
    output_tokens: int
    cache_read_tokens: int = 0        # input tokens read from the prompt cache


def cost_usd(usage: Usage, cache_read_discount: float = 0.1) -> float:
    price = PRICE_PER_MILLION[usage.model_tier]
    uncached = usage.input_tokens
    cached = usage.cache_read_tokens * cache_read_discount
    return ((uncached + cached) * price["input"] + usage.output_tokens * price["output"]) / 1_000_000


def charge_quota(store, student_id: int, usage: Usage, daily_limit_usd: float = 0.05) -> bool:
    """Add this request's cost to today's total; return False once the student is over the limit."""
    key = f"ai-spend:{student_id}:{today()}"
    spent = store.incrbyfloat(key, cost_usd(usage))
    store.expire(key, 2 * 86_400)
    return spent <= daily_limit_usd
```

(`store` is a Redis client and `today()` returns the date string; cache-read discounts differ by provider — keep them in configuration too.)

### Monitoring cost

Log for every model call: timestamp, user or tenant, feature, model, prompt version, input/output/cached tokens, computed cost, latency and outcome. Then build dashboards for **cost per day, per feature, per user, per successful task**, and alert on anomalies (a sudden 5× jump usually means a bug, an abuse pattern or a prompt change that broke caching).

## Part 2 — Latency

### Where the time goes

```text
 user presses Ask
   ├─ your backend: auth, quota, retrieval (embedding + vector search), prompt building   50–300 ms
   ├─ network to the provider                                                             20–200 ms
   ├─ queueing + processing the input ("prefill")                                         100 ms – a few s
   │      → TIME TO FIRST TOKEN (TTFT)
   ├─ generating output tokens one by one ("decode")     output_tokens ÷ tokens_per_second
   │      e.g. 400 tokens at 60 tokens/s ≈ 6.7 s
   └─ post-processing: validation, safety checks, saving                                  10–200 ms
```

Two numbers describe model latency:

- **Time to first token (TTFT)**: how long until the first word appears. Driven by input length (prefill), provider load and any reasoning before the answer starts.
- **Output speed (tokens per second)**: how fast the rest arrives. Driven by the model's size and serving infrastructure.

**Total time ≈ TTFT + output tokens ÷ output speed.** The most effective latency lever is usually **generating fewer output tokens**.

### Latency levers

| Lever | Effect |
| --- | --- |
| **Stream the response** | Perceived wait drops to the TTFT; users read while the model writes ([model APIs](/notes/system-design/model-apis/)) |
| **Shorter outputs** | Directly reduces generation time |
| **Smaller / faster model** for simple tasks | Higher tokens per second, lower TTFT |
| **Lower reasoning effort** | Less thinking before the answer |
| **Prompt caching** | Faster prefill for repeated long prefixes |
| **Less input** | Shorter prefill |
| **Parallel calls** | Run independent steps (classification and retrieval) concurrently, not one after another |
| **Response caching** | Instant answers for repeated questions |
| **Precompute** | Generate summaries, quizzes and explanations ahead of time, in batch, instead of on demand |
| **Region and network** | Use provider endpoints close to your servers |
| **Speculative UX** | Start retrieving as the user types; show "searching your notes…" status steps |

### Latency budgets per feature

| Feature | Acceptable latency | Design |
| --- | --- | --- |
| Autocomplete or inline suggestions | < 300–500 ms total | Small model, tiny prompts, or precomputed |
| Chat tutor answer | TTFT < 1–2 s, full answer in seconds | Streaming, medium model, cached prefix |
| Grading a long assignment | Minutes are fine | Queue + worker, notify when done ([message queues](/notes/system-design/message-queues/)) |
| Generating a course summary or question bank | Hours are fine | Batch API, overnight |

Choosing **synchronous vs asynchronous** per feature is one of the biggest architecture decisions in AI systems. Anything that does not need an immediate answer should run in the background — cheaper, more reliable, and not limited by request timeouts.

### Tail latency and reliability

Model APIs have long-tail latencies and occasional overload errors. Set timeouts per feature, show progress to users, retry with backoff only where the user is still waiting sensibly, and fail over to another model or a cached answer ([circuit breaker](/notes/system-design/circuit-breaker/)). Track **p50, p95 and p99** of TTFT and total time per feature, not just averages ([SLA, SLO and SLI](/notes/system-design/sla-slo-sli/)).

## Designing the experience around latency

- **Stream** text, and show **status steps** for multi-step work ("Searching course notes → Reading Lesson 7 → Writing answer").
- Let users **cancel** long generations (and stop the upstream request so you stop paying).
- For background jobs, show a **progress state** and **notify** on completion (push, email, in-app).
- Keep the rest of the page **usable** while the AI answer loads.
- Be honest about limits: "AI answers can be wrong — check the linked lesson."

## Common mistakes

- **Estimating cost from the average case** and ignoring long conversations, retries and agent loops.
- **No per-user quota**, so one user or bug creates a huge bill.
- **Frontier models for every task**, including simple classification.
- **Breaking prompt caching** with timestamps or reordered content at the start of the prompt.
- **Synchronous calls for slow, non-urgent work** that should be queued or batched.
- **Optimising cost without measuring quality.**
- **Only tracking average latency**, not TTFT and p95/p99.
- **Long, rambling outputs** nobody asked for.

## Interview questions to practise

**1. Estimate the monthly cost of an AI tutor for 10,000 students asking 5 questions a day.**
Compute requests per day (50,000), tokens per request (e.g. 3,000 in, 300 out), daily tokens (150 M in, 15 M out), multiply by per-million prices for the chosen tier, multiply by 30, then discuss levers — prompt caching, routing simple questions to a small model, trimming context, shorter answers — and quotas.

**2. What determines LLM response latency?**
Backend work and network, time to first token (queueing and processing the input, plus any reasoning), and output generation time (output tokens divided by tokens per second). Output length is usually the biggest factor; streaming hides most of it from users.

**3. How do you stop AI costs from running out of control?**
Per-user and per-feature quotas and budgets measured in tokens or cost, hard limits on agent steps and tokens, provider spend limits, real-time cost logging with anomaly alerts, and graceful degradation when limits are reached.

**4. When should an AI feature be asynchronous?**
When users do not need the result immediately — grading, report generation, bulk summarisation, content generation — so it can be queued, retried, batched at lower cost and processed without request timeouts, with progress and completion notifications.

**5. List cost-reduction levers in the order you would try them.**
Remove waste (prompt and output length, history and tool trimming), prompt caching, response caching, batch APIs for non-urgent work, lower reasoning effort, routing to smaller models, and self-hosting only at high steady volume — each validated with evaluations.

## Key takeaways

- Cost = tokens × price, with output pricier than input and huge differences between model tiers.
- Measure cost per completed task, and watch hidden multipliers: history, context, tools, reasoning, loops, retries.
- Levers: trim, cache prompts and responses, batch, lower effort, route to smaller models.
- Latency ≈ time to first token + output tokens ÷ speed; stream, shorten outputs and go async where possible.
- Enforce quotas and budgets, log usage per call, and design the UX around latency.

**Next:** build a streaming AI assistant with quotas and cost tracking in the [Module 10 lab](/notes/system-design/lab-streaming-ai-assistant/).
