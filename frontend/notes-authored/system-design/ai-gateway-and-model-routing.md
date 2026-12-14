---
title: AI Gateway and Model Routing
description: Putting one control point in front of every model call — what an AI gateway does (unified API, keys, quotas, budgets, logging, caching, fallbacks, redaction), model routing strategies from rules to classifiers to cascades, fallbacks across providers, A/B testing models and prompts, and how to build or adopt a gateway.
---

## The idea in one sentence

**An AI gateway is a service that sits between all your applications and all the model providers, giving one consistent API and one place to enforce keys, quotas, budgets, logging, caching, safety checks and fallbacks; model routing is the gateway's decision about which model should handle each request, so that every task gets a good-enough answer at the lowest cost and latency.**

It is the AI version of the [API gateway](/notes/system-design/api-gateway/): instead of guarding your services from clients, it guards your users, budget and data from — and across — model providers.

## A real-life picture: the hospital triage desk

A hospital does not send every patient to the senior surgeon. At the **triage desk**, a nurse quickly assesses each patient: minor cuts go to the nurse on duty, fevers to a general doctor, chest pain straight to the cardiologist. Every visit is recorded, the hospital tracks how busy and how costly each department is, and if one department is overwhelmed, patients are redirected.

The AI gateway is that triage desk. Simple requests go to small, cheap models; complex ones to frontier models; everything is recorded; and if a provider is down, traffic is redirected.

## Why teams end up building one

Without a gateway, every feature team calls model APIs directly:

- API keys are scattered across services (and sometimes leaked).
- Each team implements its own retries, timeouts, logging and cost tracking — or does not.
- Nobody knows total spend per feature or per customer until the invoice arrives.
- Switching a model or provider means changing code in ten places.
- Safety checks and personal-data redaction are inconsistent.

```text
 Without a gateway                              With a gateway
 Tutor service ──► Provider A                   Tutor service  ─┐                ┌─► Provider A (frontier)
 Support bot  ──► Provider A                    Support bot    ─┼─► AI gateway ──┼─► Provider A (small)
 Grading jobs ──► Provider B                    Grading jobs   ─┤   (one API)    ├─► Provider B
 Search       ──► Embedding API                 Search         ─┘                └─► Self-hosted model
```

## What an AI gateway does

| Capability | What it means |
| --- | --- |
| **Unified API** | One request format for all models and providers; adapters translate ([model APIs](/notes/system-design/model-apis/)) |
| **Credential management** | Provider keys live only in the gateway (from a secrets manager); apps authenticate to the gateway with their own identities |
| **Routing** | Choose the model per request — by feature, rules, classifier or cascade (below) |
| **Quotas and rate limits** | Per user, tenant, feature and provider, in requests and in tokens ([rate limiting](/notes/system-design/rate-limiting/)) |
| **Budgets** | Daily/monthly spend limits per feature or customer, with alerts and degradation ([AI cost and latency](/notes/system-design/ai-cost-and-latency/)) |
| **Reliability** | Timeouts, retries with backoff, circuit breakers, fallbacks to other models or providers ([circuit breaker](/notes/system-design/circuit-breaker/)) |
| **Caching** | Exact and semantic response caching; help with prompt caching ([caching and queues for AI](/notes/system-design/caching-and-queues-for-ai/)) |
| **Guardrails** | Input and output checks, personal-data redaction, policy enforcement ([guardrails and AI security](/notes/system-design/guardrails-and-ai-security/)) |
| **Observability** | Logs of every call: feature, user, model, prompt version, tokens, cost, latency, outcome; traces; dashboards ([AI evaluation and monitoring](/notes/system-design/ai-evaluation-and-monitoring/)) |
| **Experiments** | Split traffic between models or prompt versions and compare quality, cost and latency |
| **Governance** | Which teams may use which models; data-residency rules; audit trails |

A request through the gateway:

```text
 App ─► authenticate app ─► check quota & budget ─► input guardrails / redaction ─► cache lookup
     ─► route (choose model) ─► call provider (timeout, retry, breaker, fallback) ─► output guardrails
     ─► log tokens, cost, latency ─► stream response back to app
```

## Model routing strategies

### 1. Static routing by feature

Each feature is configured with a model: autocomplete → small model; tutor chat → mid-tier; assignment feedback → frontier. Simple, predictable, and the right starting point.

```yaml
routes:
  quiz-hint:        { model: small-fast,   max_output_tokens: 200 }
  tutor-chat:       { model: mid-tier,     max_output_tokens: 800, fallback: small-fast }
  essay-feedback:   { model: frontier,     max_output_tokens: 2000, async: true }
  ticket-triage:    { model: small-fast,   max_output_tokens: 50 }
```

### 2. Rule-based routing

Choose by request properties: input length, language, presence of code or images, customer tier ("enterprise tenants get the frontier model"), time of day or remaining budget.

### 3. Classifier routing

A small, fast model (or a lightweight trained classifier) predicts how hard the request is, and routes accordingly:

```python
def route(request: dict, classify) -> str:
    """Return a model tier for a tutor question."""
    if request["feature"] != "tutor-chat":
        return FEATURE_DEFAULTS[request["feature"]]
    if len(request["question"]) < 80 and classify(request["question"]) == "definition":
        return "small-fast"                                  # "What is a CDN?"
    if "```" in request["question"] or classify(request["question"]) == "debugging":
        return "frontier"                                    # code and multi-step reasoning
    return "mid-tier"
```

The classifier's own cost and latency must be small compared with the savings.

### 4. Cascades (try cheap first, escalate if needed)

```text
 request ─► small model ─► confident and passes checks? ── yes ─► answer
                                    │ no
                                    ▼
                             frontier model ─► answer
```

"Confidence" can come from a self-reported score, a verifier check (does the answer cite valid sources? does the code pass tests? does the JSON validate?), or a quality classifier. Cascades save money when most requests are easy, but add latency for the hard ones and need a reliable escalation signal.

### 5. Measure before you route

Routing is only worth it if quality holds. Before routing more traffic to a cheaper model, run your **evaluation set** on both models for that feature, and compare **cost per successful outcome**, not cost per request. Sometimes the strongest model at lower reasoning effort beats a cascade on both cost and quality — measure the simpler alternative first.

## Fallbacks and multi-provider resilience

Providers have outages, rate limits and regional incidents. A gateway can:

- **Retry** transient errors with backoff and jitter.
- **Fall back** to another model or provider when a circuit breaker opens or a request times out — with prompts adapted per model (prompts are not perfectly portable).
- **Degrade**: a smaller model, shorter answers, or a cached/canned response ("The tutor is busy — your question has been saved").
- **Shed load** for low-priority features first (batch summarisation before live tutoring).

Fallbacks change behaviour, so log which model actually served each request and monitor quality per model.

## A/B testing models and prompts

The gateway is the natural place to run controlled experiments:

```text
 tutor-chat traffic ─► 90% → prompt v7 + model X   (control)
                    └► 10% → prompt v8 + model X   (variant)
 compare: helpfulness ratings, escalation rate, groundedness score, tokens, latency, cost
```

Assign users consistently (hash of user ID) so each student sees one variant, run long enough to collect meaningful numbers, and keep offline evaluation as a gate before any online test.

## Build or adopt?

| Option | Examples | Fits |
| --- | --- | --- |
| **A thin internal library** | One shared module wrapping model calls with logging and limits | Small teams, one or two services |
| **Self-hosted open-source gateway** | LiteLLM proxy, Portkey (open-source gateway), Envoy AI Gateway, Kong AI plugins | Several services and providers, need control and zero licence cost |
| **Managed gateways** | Cloud provider AI gateways, Cloudflare AI Gateway, commercial LLMOps platforms | Want features fast, accept a vendor in the path |

Whatever you choose, the gateway becomes **critical infrastructure**: run several instances, keep it stateless (counters in Redis), add minimal latency, and make sure an outage of the gateway's own dependencies (Redis, logging) degrades gracefully rather than blocking all AI features. And because all prompts and responses pass through it, it holds **sensitive data** — secure and audit it accordingly.

## A minimal gateway sketch

```python
import time


class AIGateway:
    def __init__(self, models: dict, router, quotas, breakers, log, guard):
        self.models, self.router, self.quotas = models, router, quotas
        self.breakers, self.log, self.guard = breakers, log, guard

    def complete(self, app: str, user_id: str, feature: str, system: str, messages: list[dict]) -> dict:
        self.quotas.check(app, user_id, feature)                        # raises when over quota or budget
        messages = self.guard.check_input(feature, messages)            # redaction, policy checks
        tier = self.router(feature, messages)
        for candidate in [tier, *FALLBACKS.get(tier, [])]:
            if self.breakers[candidate].is_open():
                continue
            started = time.perf_counter()
            try:
                result = self.models[candidate].complete(system, messages, max_tokens=LIMITS[feature])
            except Exception:
                self.breakers[candidate].record_failure()
                continue
            self.breakers[candidate].record_success()
            text = self.guard.check_output(feature, result.text)
            self.quotas.charge(app, user_id, feature, result)
            self.log(app=app, user=user_id, feature=feature, model=result.model, tier=candidate,
                     input_tokens=result.input_tokens, output_tokens=result.output_tokens,
                     latency_ms=round((time.perf_counter() - started) * 1000))
            return {"text": text, "model": result.model}
        raise RuntimeError("All models unavailable")
```

(`FALLBACKS` and `LIMITS` are configuration; the model objects follow the provider-agnostic interface from [model APIs](/notes/system-design/model-apis/); a production gateway also streams.)

## Common mistakes

- **Provider keys in every service** instead of one gateway.
- **Routing to cheaper models without evaluation**, silently reducing quality.
- **Fallbacks that send the same prompt unchanged** to a very different model.
- **A single gateway instance** or a gateway that fails closed when its log store is down.
- **No per-feature budgets**, so one feature consumes everyone's quota.
- **Logging full prompts with personal data** without redaction, access control and retention limits.
- **Over-engineering** a gateway before there are multiple teams, models or providers.

## Interview questions to practise

**1. What is an AI gateway and why use one?**
A central service in front of all model providers offering one API and one place for credentials, routing, quotas, budgets, retries, fallbacks, caching, guardrails, logging and experiments — avoiding scattered keys, inconsistent safety and invisible costs.

**2. Describe model routing strategies.**
Static per-feature routing; rule-based routing on request properties; classifier routing using a small model to estimate difficulty; and cascades that try a cheap model first and escalate when a verifier or confidence check fails — each validated against an evaluation set.

**3. How do you make AI features resilient to a provider outage?**
Timeouts, retries with backoff, circuit breakers per model, fallbacks to other models or providers with adapted prompts, degraded modes and load shedding for low-priority features, with logging of which model served each request.

**4. How would you A/B test a new prompt version?**
After it passes offline evaluation, route a small, consistently assigned share of users to it through the gateway, compare quality signals, escalation rates, cost and latency against the control, and expand or roll back based on the results.

**5. What risks does an AI gateway introduce?**
It is a single point of failure and a latency hop, and it concentrates sensitive prompts and keys — so it needs redundancy, statelessness, graceful degradation, strong access control, redaction and audited, retention-limited logs.

## Key takeaways

- An AI gateway centralises access, routing, limits, reliability, safety and observability for model calls.
- Route by feature first; add rules, classifiers or cascades only when evaluation shows savings without quality loss.
- Fall back across models and providers with adapted prompts, and log who actually served each request.
- Use the gateway for controlled experiments on models and prompts.
- Treat the gateway as critical, sensitive infrastructure.

**Next:** making AI faster and cheaper with reuse and background processing — [caching and queues for AI](/notes/system-design/caching-and-queues-for-ai/).
