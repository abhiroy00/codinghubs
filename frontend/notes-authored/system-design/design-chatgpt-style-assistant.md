---
title: "Case Study: Design a ChatGPT-Style Assistant"
description: An interview-style design of a large-scale AI chat assistant — requirements and estimates in tokens and GPUs, the request path from client to model, streaming at scale, conversation storage and context management, file uploads and tools, model serving and capacity, quotas and tiers, safety, caching, multi-region reliability and cost control.
---

## The problem

Design a general-purpose AI chat assistant: users have conversations with a language model in a web and mobile app, see answers stream in, continue old conversations, upload files, and the assistant can use tools such as web search or code execution. Think of consumer AI assistants, or a learning platform's AI tutor at national scale.

The interesting parts are different from classic web systems: **GPU-bound inference**, **token-based capacity and cost**, **long-lived streaming responses**, **conversation context management**, **safety at scale** and **tiered quotas**. Use the [interview framework](/notes/system-design/interview-framework/).

## Step 1 — Requirements

### Functional

1. Send a message and receive a **streamed** answer.
2. Conversations are saved; users can list, rename, continue and delete them; history syncs across devices.
3. Users can **upload files** (PDFs, images) and ask about them.
4. The assistant can call **tools** (web search, code execution, retrieval over the user's files).
5. **Free and paid tiers** with different models and limits.
6. Users can stop generation, regenerate an answer, and give feedback.

Out of scope: training models; voice mode (mention briefly).

### Non-functional

- **Time to first token** under ~1–2 seconds for most requests; smooth streaming.
- **High availability** for chat; graceful degradation under load (queue, smaller model, honest messages).
- **Durability** for conversations; **privacy** and deletion on request.
- **Safety**: policy enforcement on inputs and outputs, abuse prevention.
- **Cost efficiency**: inference is the dominant cost.
- **Scale**: assume 20 million daily active users.

## Step 2 — Estimation (in tokens, not just requests)

| Quantity | Estimate |
| --- | --- |
| DAU | 20 M |
| Messages per user per day | 10 → **200 M messages/day** ≈ 2,300/s average, ~10,000/s peak |
| Tokens per request | Input ~3,000 (history + system + files, much of it cacheable), output ~400 |
| Output tokens per day | 200 M × 400 = **80 billion** |
| Input tokens per day | 200 M × 3,000 = **600 billion** (a large share served from prompt cache) |
| Peak output rate | 10,000 req/s × 400 tokens ÷ ~10 s generation ≈ **400,000 output tokens/s** being generated |
| Concurrent streams at peak | ~10,000 req/s × ~10 s ≈ **100,000 open streams** |
| Conversation storage | 200 M messages × ~2 KB ≈ 400 GB/day of message data |

**What the numbers tell us**: the system is bounded by **GPU capacity measured in tokens per second**, not by web servers; the streaming layer must hold ~100k long-lived connections; caching repeated prefixes and controlling output length are the biggest cost levers; and conversation storage is large but ordinary.

## Step 3 — API

```text
POST   /v1/conversations                         → {conversation_id}
POST   /v1/conversations/{id}/messages           {content, attachments[], model_preference}
       → 200 text/event-stream:  message_start · delta… · tool_status… · message_done{usage} | error
POST   /v1/conversations/{id}/messages/{mid}/stop
POST   /v1/conversations/{id}/messages/{mid}/regenerate
GET    /v1/conversations?cursor=…                → list (title, updated_at)
GET    /v1/conversations/{id}/messages?cursor=…  → paginated history
DELETE /v1/conversations/{id}
POST   /v1/uploads                               → pre-signed URL for direct upload to object storage
POST   /v1/messages/{mid}/feedback               {rating, comment}
```

Streaming uses server-sent events over HTTP ([long polling, WebSockets and SSE](/notes/system-design/long-polling-websockets-sse/)); clients reconnect to an in-progress message by ID if the connection drops.

## Step 4 — Data model

```text
users             user_id | tier | settings | created_at
conversations     conversation_id | user_id | title | model | updated_at | deleted_at
messages          conversation_id | message_id (time-ordered) | role | content (text / blocks) |
                  attachments | model | usage(input, output, cached) | status | created_at
attachments       attachment_id | user_id | object_key | type | size | extracted_text_ref | status
conversation_summaries  conversation_id | upto_message_id | summary      (for long conversations)
usage_ledger      user_id | day | tokens_in | tokens_out | cost          (quotas and billing)
feedback          message_id | user_id | rating | comment
```

Messages are naturally partitioned by `conversation_id` and read in order — a wide-column store or a sharded relational database both work ([sharding and consistent hashing](/notes/system-design/sharding-and-consistent-hashing/)). Attachments live in object storage; extracted text and embeddings go to a per-user retrieval index.

## Step 5 — High-level design

```text
 Clients ─► CDN / edge ─► API gateway (auth, rate limits) ─► Chat service (stateless, streams SSE)
                                                                │
              ┌─────────────────────────────────────────────────┼───────────────────────────────┐
              ▼                          ▼                      ▼                               ▼
     Conversation store       Context builder           Orchestrator (tool loop)       Safety service
     (messages, summaries)    (history, summaries,      ├─► Tools: web search, code     (input/output
                               file retrieval, memory)  │    sandbox, file retrieval     classifiers)
                                                        ▼
                                             AI gateway / inference router ──► model serving clusters
                                             (quotas, routing, fallbacks)      (GPU pools per model,
                                                                                continuous batching,
                                                                                prefix caching)
     Usage ledger & billing ◄── usage events (Kafka) ──► analytics, evaluation sampling, abuse detection
```

### The request path, step by step

1. The client POSTs a message; the **API gateway** authenticates and applies request rate limits.
2. The **chat service** stores the user message, checks the user's **token quota** for their tier, and opens an SSE stream.
3. The **safety service** screens the input (fast classifiers; personal-data handling).
4. The **context builder** assembles the prompt within a token budget: system instructions (stable, cacheable prefix), conversation summary + recent turns, retrieved passages from uploaded files, user memory/preferences ([tokens and context windows](/notes/system-design/tokens-and-context-windows/)).
5. The **orchestrator** calls the model through the **AI gateway**, which routes to the right model and region ([AI gateway and model routing](/notes/system-design/ai-gateway-and-model-routing/)). If the model requests tools, the orchestrator runs them (in sandboxes, with permissions) and continues the loop ([AI agents and tools](/notes/system-design/ai-agents-and-tools/)).
6. Tokens stream back through the chat service to the client; output safety checks run on the stream (with the ability to stop and replace an unsafe completion).
7. On completion, the assistant message, usage and status are saved; a **usage event** updates the ledger; a **title** is generated asynchronously for new conversations.

## Step 6 — Deep dives

### Deep dive 1: model serving and capacity

The heart of the system is GPU inference.

- **Prefill vs decode**: processing the input (prefill) is compute-heavy but parallel; generating output (decode) produces one token at a time per request and is memory-bandwidth-bound. Servers mix many requests together.
- **Continuous batching**: inference servers (vLLM, TensorRT-LLM, SGLang and providers' own stacks) add and remove requests from the running batch at every step, keeping GPUs busy and dramatically raising throughput.
- **KV cache**: the attention state of the prompt is kept in GPU memory while generating; it limits how many concurrent requests fit. **Prefix caching** reuses the KV cache for shared prefixes (system prompt, conversation history) across requests — the same idea as provider prompt caching.
- **Capacity planning** in tokens per second per GPU (per model): if one GPU replica sustains, say, 3,000 output tokens/s across its batch, 400,000 tokens/s at peak needs ~130+ replicas of that model, plus headroom and failover capacity. Larger models need more GPUs per replica.
- **Separate pools** per model size and per tier; autoscaling is slow (GPUs take minutes to provision and load weights), so keep warm capacity and use **queues with admission control** during spikes.
- **Using a hosted provider** instead: the same reasoning applies, but your limits become the provider's tokens-per-minute quotas and your cost is per token.

### Deep dive 2: streaming at scale

- 100,000 concurrent SSE streams spread over many chat-service instances (async servers hold thousands each).
- Keep the **generation independent of the client connection**: the orchestrator writes tokens to a short-lived per-message buffer (for example a Redis stream); the chat service relays them to the client. If the client reconnects (mobile network switch), it resumes from the last received offset. If the user presses **Stop**, the orchestrator cancels generation (saving cost).
- Proxies must not buffer streams; idle timeouts must allow long generations; heartbeats keep connections alive.

### Deep dive 3: context management for long conversations

- Send **recent turns verbatim**, replace older turns with a **rolling summary**, and retrieve specific older messages or file passages when relevant ([retrieval-augmented generation](/notes/system-design/retrieval-augmented-generation/)).
- Keep the **stable prefix stable** (system prompt, tool definitions, summary) to maximise prompt-cache hits.
- Enforce a **per-request token budget** per tier; when exceeded, summarise or ask the user to start a new conversation.
- **Memory** across conversations (user preferences) is stored as reviewable facts with user controls ([agent memory and multi-agent systems](/notes/system-design/agent-memory-and-multi-agent/)).

### Deep dive 4: file uploads

```text
 client ─► POST /uploads → pre-signed URL ─► object storage ─► event ─► worker: virus scan, text extraction/OCR,
          chunking, embeddings into the user's private index ─► attachment status = ready
```

Small files can be placed directly into the context; large ones are retrieved from. Files are private to the user (or the shared workspace), encrypted, and deleted with the conversation or account.

### Deep dive 5: quotas, tiers and fairness

- Quotas in **tokens or cost**, not just message counts, per user per window, enforced before the model call and charged with actual usage afterwards ([AI cost and latency](/notes/system-design/ai-cost-and-latency/)).
- Tiers map to models, maximum context, tools and limits; the router enforces them.
- Under overload: **priority** for paid tiers, queueing with an honest wait message, routing free traffic to smaller models, and shedding non-essential work (title generation, analytics).

### Deep dive 6: safety and abuse

Layered checks on input and output, tool sandboxes, rate limits, abuse detection on usage patterns, reporting and review workflows, and red-team suites run on every model or prompt change ([guardrails and AI security](/notes/system-design/guardrails-and-ai-security/)). Safety classifiers must be fast (they sit in the latency path) — run them in parallel with the start of generation where possible.

### Deep dive 7: caching

- **Prompt/prefix caching**: the biggest saver — system prompts and conversation history are re-sent every turn.
- **Response caching** is of limited use for personal conversations, but helps for common one-off questions on public pages and for generated titles of identical first messages ([caching and queues for AI](/notes/system-design/caching-and-queues-for-ai/)).
- **Tool result caching**: web search results for popular queries, for a short time.

### Deep dive 8: reliability and multi-region

- Stateless services in multiple zones; conversation stores replicated; GPU pools in several regions.
- The inference router fails over between regions and models; when capacity is short, degrade gracefully.
- Generation is not idempotent (each run differs), so retries after partial streaming need care: resume from the buffer where possible; otherwise clearly regenerate.
- SLOs on time to first token, stream completion rate and error rate; dashboards for queue depth, GPU utilisation, KV-cache pressure and cost per message ([AI evaluation and monitoring](/notes/system-design/ai-evaluation-and-monitoring/)).

## Step 7 — Bottlenecks and trade-offs

| Bottleneck | Mitigation |
| --- | --- |
| GPU capacity at peak | Continuous batching, prefix caching, routing to smaller models, admission control, warm pools, multi-region |
| Long contexts | Summaries, retrieval, per-tier limits, caching |
| Output length driving cost and latency | Concise default style, max tokens per tier, "continue" on demand |
| Streaming connection count | Async servers, resumable buffers, horizontal scaling |
| Safety latency | Fast classifiers, parallel checks, streaming output moderation |
| Storage growth | Retention policies, compression, tiered storage, user deletion |

## Interview questions to practise

**1. Why is capacity planning for an AI assistant different from a normal web app?**
The bottleneck is GPU inference measured in tokens per second, driven by output length, context length and concurrency, not request count; capacity is slow to add, so it needs token-based estimates, continuous batching, prefix caching, admission control, routing to smaller models and warm headroom.

**2. How do you stream responses reliably at scale?**
Decouple generation from the client connection: the orchestrator writes tokens to a per-message buffer, the chat service relays them over SSE, clients resume from offsets after reconnecting, and stop requests cancel generation; proxies are configured not to buffer and to allow long-lived connections.

**3. How do you handle very long conversations?**
Recent turns verbatim, a rolling summary of older turns, retrieval of relevant older content and file passages, a stable cacheable prefix, per-tier token budgets, and reviewable long-term memory for preferences.

**4. How do you enforce free vs paid tiers fairly?**
Token- or cost-based quotas per user enforced before and charged after each call, tier-specific models, context sizes and tools set by the router, and priority admission for paid users during overload, with honest messaging and degraded modes for free users.

**5. What happens during a GPU capacity shortage?**
Admission control queues or rejects excess requests, paid traffic is prioritised, free traffic is routed to smaller models with shorter outputs, non-essential tasks are shed, other regions or providers absorb load, and users see clear status messages.

## Key takeaways

- Estimate in tokens; inference capacity (tokens per second per GPU) is the core constraint and cost.
- Separate concerns: chat/streaming, context building, orchestration and tools, safety, AI gateway, model serving.
- Stream through resumable buffers; let users stop generation.
- Manage context with summaries, retrieval and cacheable prefixes; enforce token-based quotas by tier.
- Plan for overload with admission control, routing, degradation and multi-region failover.

**Next:** a focused business application — [design an AI customer support system](/notes/system-design/design-ai-customer-support/).
