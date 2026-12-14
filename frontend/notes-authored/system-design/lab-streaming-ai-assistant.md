---
title: "Lab: Build a Streaming AI Assistant"
description: Build a production-shaped AI tutor backend with FastAPI — server-sent event streaming to the browser, a provider-agnostic model interface with a free practice model and an optional real model, conversation history in Redis, per-student daily quotas, cancellation, mid-stream error handling, usage logging, a cost report and a small latency test.
---

## What you will build

A small AI tutor service that has the **shape of a real production system**, even though it is only a few hundred lines:

```text
 Browser (fetch + stream reader) ──POST /api/ask──► FastAPI backend
      ▲                                               ├─ per-student daily quota (Redis)
      │   server-sent events:                         ├─ conversation history (Redis, last 6 turns)
      │   start → delta … delta → done | error        ├─ system prompt from a versioned file
      └───────────────────────────────────────────────├─ model interface ──► FakeModel (free, default)
                                                      │                  └─► AnthropicModel (optional)
                                                      └─ usage log (usage.jsonl) ──► cost_report.py
```

You will see, measure and break: **streaming and time to first token**, **conversation memory**, **quotas**, **cancellation**, **errors in the middle of a stream**, and **cost tracking**. It applies [model APIs](/notes/system-design/model-apis/), [tokens and context windows](/notes/system-design/tokens-and-context-windows/), [prompt engineering](/notes/system-design/prompt-engineering/) and [AI cost and latency](/notes/system-design/ai-cost-and-latency/).

**Cost:** the lab runs completely free with the built-in practice model, which streams a simulated answer. Connecting a real model is optional (Step 10) and costs a small amount per question — only do it with an API key you are allowed to use and a spending limit set.

## What you need

- Python 3.10+, Docker (for Redis), a browser.
- `pip install fastapi "uvicorn[standard]" "redis>=5" requests` (and `anthropic` only for Step 8).
- About 75 minutes.

```text
ai-tutor-lab/
├── app.py
├── models.py
├── system_prompt_v1.txt
├── index.html
├── cost_report.py
└── latency_test.py
```

```bash
$ docker run -d --name tutor-redis -p 6379:6379 redis:7
```

## Step 1 — The model interface

`models.py` defines what the rest of the app needs from a model: an **async stream of events** — text pieces, then one usage record. The practice model imitates a real one (a delay before the first token, then word-by-word output) and can fail on purpose:

```python
import asyncio
import os
import random


class FakeModel:
    """Free practice model: streams a canned answer with realistic timing. No network calls."""

    def __init__(self):
        self.failure_rate = float(os.environ.get("FAKE_FAILURE_RATE", "0"))

    async def stream(self, system: str, messages: list[dict], max_tokens: int):
        question = messages[-1]["content"]
        answer = (
            f"(Practice model) You asked: \"{question[:80]}\". In a real deployment the tutor would "
            "explain the idea with a simple Indian example, point to the lesson it used, and end with "
            "a practice question. Notice how this text arrives word by word instead of all at once, "
            "and how the first word appeared only after a short pause — that pause is the time to "
            "first token."
        )
        await asyncio.sleep(0.7)                                  # simulated time to first token
        for index, word in enumerate(answer.split(" ")):
            if self.failure_rate and index == 20 and random.random() < self.failure_rate:
                raise RuntimeError("simulated provider error in the middle of the stream")
            await asyncio.sleep(0.03)                             # simulated output speed (~30 words/s)
            yield {"type": "text", "text": word + " "}
        prompt_chars = len(system) + sum(len(m["content"]) for m in messages)
        yield {"type": "usage", "model": "fake", "stop_reason": "end_turn",
               "input_tokens": prompt_chars // 4, "output_tokens": len(answer) // 4}


class AnthropicModel:
    """A real hosted model behind the same interface (Step 8)."""

    def __init__(self, model_id: str):
        import anthropic
        self.client = anthropic.AsyncAnthropic()      # reads ANTHROPIC_API_KEY on the server only
        self.model_id = model_id

    async def stream(self, system: str, messages: list[dict], max_tokens: int):
        async with self.client.messages.stream(
            model=self.model_id,
            max_tokens=max_tokens,
            system=system,
            messages=messages,
            output_config={"effort": "low"},          # tutoring chat: keep reasoning light and fast
        ) as stream:
            async for text in stream.text_stream:
                yield {"type": "text", "text": text}
            final = await stream.get_final_message()
        yield {"type": "usage", "model": final.model, "stop_reason": final.stop_reason,
               "input_tokens": final.usage.input_tokens, "output_tokens": final.usage.output_tokens}


def get_model():
    if os.environ.get("MODEL_PROVIDER", "fake") == "anthropic":
        return AnthropicModel(os.environ.get("MODEL_ID", "claude-opus-5-5"))
    return FakeModel()
```

Usage arrives as an **event in the stream**, not as shared state on the model object, so concurrent requests never mix up each other's numbers.

## Step 2 — The system prompt

`system_prompt_v1.txt` — versioned in its file name, and logged with every request:

```text
You are the AI tutor for "System Design with AI", a course for college students and working
professionals in India.

Explain concepts simply, with an everyday Indian example where it helps. If you are not sure,
say so and suggest asking the batch mentor rather than guessing. For graded assignments, give
hints instead of full solutions, because students learn by solving them.

Keep answers under 150 words and end with one short practice question.
```

## Step 3 — The backend

`app.py`:

```python
import json
import os
import time
import uuid
from pathlib import Path

import redis.asyncio as redis
from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import HTMLResponse, StreamingResponse
from pydantic import BaseModel, Field

from models import get_model

PROMPT_VERSION = "v1"
SYSTEM_PROMPT = Path(f"system_prompt_{PROMPT_VERSION}.txt").read_text(encoding="utf-8")
DAILY_QUESTIONS = int(os.environ.get("DAILY_QUESTIONS", "20"))
HISTORY_TURNS = 6                                    # keep the last 6 question–answer pairs
MAX_ANSWER_TOKENS = 800

store = redis.from_url(os.environ.get("REDIS_URL", "redis://localhost:6379/0"), decode_responses=True)
model = get_model()
app = FastAPI()


class Ask(BaseModel):
    student_id: int                                  # demo only: real apps take this from the login session
    conversation_id: str | None = None
    question: str = Field(min_length=1, max_length=2000)


def sse(event: str, data: dict) -> str:
    return f"event: {event}\ndata: {json.dumps(data)}\n\n"


def log_usage(record: dict) -> None:
    with open("usage.jsonl", "a", encoding="utf-8") as file:
        file.write(json.dumps(record) + "\n")


@app.get("/")
async def page() -> HTMLResponse:
    return HTMLResponse(Path("index.html").read_text(encoding="utf-8"))


@app.post("/api/ask")
async def ask(body: Ask, request: Request):
    # 1. Quota: count the question before calling the model (refunded below if the model fails)
    quota_key = f"quota:{body.student_id}:{time.strftime('%Y-%m-%d')}"
    used = await store.incr(quota_key)
    await store.expire(quota_key, 2 * 86_400)
    if used > DAILY_QUESTIONS:
        raise HTTPException(429, f"You have used today's {DAILY_QUESTIONS} tutor questions. They reset at midnight.",
                            headers={"Retry-After": "3600"})

    # 2. Conversation history: the model is stateless, so we send recent turns every time
    conversation_id = body.conversation_id or uuid.uuid4().hex
    history_key = f"history:{conversation_id}"
    history = [json.loads(item) for item in await store.lrange(history_key, -HISTORY_TURNS * 2, -1)]
    messages = history + [{"role": "user", "content": body.question}]

    async def events():
        started = time.perf_counter()
        first_token_at = None
        parts, usage, outcome = [], {}, "completed"
        yield sse("start", {"conversation_id": conversation_id, "questions_left": DAILY_QUESTIONS - used})

        stream = model.stream(SYSTEM_PROMPT, messages, max_tokens=MAX_ANSWER_TOKENS)
        try:
            async for event in stream:
                if event["type"] == "usage":
                    usage = event
                    continue
                if first_token_at is None:
                    first_token_at = time.perf_counter()
                parts.append(event["text"])
                yield sse("delta", {"text": event["text"]})
                if await request.is_disconnected():          # the student pressed Cancel or closed the tab
                    outcome = "cancelled"
                    break
        except Exception as error:                           # errors can arrive after we already sent text
            outcome = "error"
            await store.decr(quota_key)                       # do not charge the student for our failure
            yield sse("error", {"message": "The tutor had a problem. Your question was not counted. Please try again."})
            usage = {"error": str(error)}
        finally:
            await stream.aclose()                             # stop the upstream generation (and its cost)

        if outcome == "completed":
            await store.rpush(history_key,
                              json.dumps({"role": "user", "content": body.question}),
                              json.dumps({"role": "assistant", "content": "".join(parts)}))
            await store.expire(history_key, 86_400)

        finished = time.perf_counter()
        record = {
            "at": time.strftime("%Y-%m-%dT%H:%M:%S"),
            "student_id": body.student_id,
            "conversation_id": conversation_id,
            "prompt_version": PROMPT_VERSION,
            "outcome": outcome,
            "ttft_ms": round((first_token_at - started) * 1000) if first_token_at else None,
            "total_ms": round((finished - started) * 1000),
            **{k: v for k, v in usage.items() if k != "type"},
        }
        log_usage(record)
        if outcome == "completed":
            yield sse("done", record)

    return StreamingResponse(events(), media_type="text/event-stream",
                             headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})
```

Read it once more and find each production concern: quota, statelessness, prompt version, streaming, cancellation, mid-stream errors, refunds, history only for completed answers, usage logging.

## Step 4 — The browser client

`EventSource` only supports GET requests, so the page reads the streamed POST response with `fetch` and a stream reader. `index.html`:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>AI Tutor Lab</title>
  <style>
    body { font-family: system-ui, sans-serif; max-width: 720px; margin: 2rem auto; padding: 0 1rem; }
    textarea { width: 100%; height: 4rem; }
    #answer { white-space: pre-wrap; border: 1px solid #ccc; padding: 1rem; min-height: 6rem; margin-top: 1rem; }
    #metrics { color: #555; font-size: 0.9rem; }
  </style>
</head>
<body>
  <h1>AI Tutor (lab)</h1>
  <textarea id="question">Explain a circuit breaker with an example.</textarea>
  <button id="ask">Ask</button> <button id="cancel" disabled>Cancel</button> <button id="new">New conversation</button>
  <p id="status"></p>
  <div id="answer"></div>
  <p id="metrics"></p>
  <script>
    const $ = id => document.getElementById(id)
    let controller = null
    let conversationId = null

    function handle(event, data, timing) {
      if (event === 'start') {
        conversationId = data.conversation_id
        $('status').textContent = `Thinking… (${data.questions_left} questions left today)`
      } else if (event === 'delta') {
        if (timing.firstAt === null) timing.firstAt = performance.now()
        $('answer').textContent += data.text
      } else if (event === 'done') {
        $('status').textContent = 'Done'
        const clientTtft = Math.round(timing.firstAt - timing.started)
        $('metrics').textContent = `TTFT ${clientTtft} ms (server ${data.ttft_ms} ms) · total ${data.total_ms} ms · ` +
          `${data.input_tokens} input / ${data.output_tokens} output tokens · model ${data.model}`
      } else if (event === 'error') {
        $('status').textContent = data.message
      }
    }

    async function ask() {
      controller = new AbortController()
      $('answer').textContent = ''
      $('metrics').textContent = ''
      $('cancel').disabled = false
      const timing = { started: performance.now(), firstAt: null }
      try {
        const response = await fetch('/api/ask', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ student_id: 5012, conversation_id: conversationId, question: $('question').value }),
          signal: controller.signal,
        })
        if (!response.ok) {
          $('status').textContent = (await response.json()).detail
          return
        }
        const reader = response.body.getReader()
        const decoder = new TextDecoder()
        let buffer = ''
        while (true) {
          const { value, done } = await reader.read()
          if (done) break
          buffer += decoder.decode(value, { stream: true })
          let boundary
          while ((boundary = buffer.indexOf('\n\n')) >= 0) {           // one SSE event per blank line
            const raw = buffer.slice(0, boundary)
            buffer = buffer.slice(boundary + 2)
            const event = raw.match(/^event: (.*)$/m)[1]
            const data = JSON.parse(raw.match(/^data: (.*)$/m)[1])
            handle(event, data, timing)
          }
        }
      } catch (error) {
        $('status').textContent = error.name === 'AbortError' ? 'Cancelled' : 'Connection problem'
      } finally {
        $('cancel').disabled = true
      }
    }

    $('ask').onclick = ask
    $('cancel').onclick = () => controller && controller.abort()
    $('new').onclick = () => { conversationId = null; $('answer').textContent = ''; $('status').textContent = 'New conversation' }
  </script>
</body>
</html>
```

## Step 5 — Run it and watch the stream

```bash
$ uvicorn app:app --port 8000
```

Open **http://localhost:8000** and ask a question. Watch:

- the status changes to "Thinking…" immediately (the `start` event),
- a short pause (time to first token), then words appear one by one,
- the metrics line shows TTFT, total time and token counts.

Open the browser's developer tools → Network → the `ask` request → **EventStream** or **Response** tab, and look at the raw `event:` / `data:` lines.

## Step 6 — Memory, quotas and cancellation

**Conversation memory.** Ask "Explain caching", then "Give me another example of that". The second request includes the first turn from Redis:

```bash
$ docker exec tutor-redis redis-cli KEYS 'history:*'
$ docker exec tutor-redis redis-cli LRANGE history:<conversation_id> 0 -1
```

Press **New conversation** and ask the follow-up again: without history, "that" has no meaning — the model is stateless.

**Quota.** Restart the server with a small limit and ask four questions:

```bash
$ DAILY_QUESTIONS=3 uvicorn app:app --port 8000
```

The fourth returns `429` with a friendly message. Check the counter: `docker exec tutor-redis redis-cli GET quota:5012:<today's date>`.

**Cancellation.** Ask a question and press **Cancel** after a few words. In `usage.jsonl`, the record has `"outcome": "cancelled"` and no history was saved. With a real model, closing the upstream stream means you stop paying for tokens nobody will read.

## Step 7 — Failures in the middle of a stream

```bash
$ FAKE_FAILURE_RATE=0.5 uvicorn app:app --port 8000
```

Ask several questions. About half stop after ~20 words with the error message. Notice:

- The HTTP status was already **200** when the error happened — errors after streaming begins must be sent **as events**, and the client must handle them.
- The quota counter was **refunded** (check it in Redis).
- The broken answer was **not saved** to history, so the next question is not confused by it.

## Step 8 — Cost report

`cost_report.py` turns the usage log into a cost summary, using prices kept in one place:

```python
import json
from collections import defaultdict

USD_PER_MILLION = {                         # illustrative: update from your provider's current price list
    "fake": {"input": 2.00, "output": 10.00},
    "claude-opus-5-5": {"input": 4.00, "output": 20.00},
}
RUPEES_PER_USD = 85

totals = defaultdict(lambda: {"requests": 0, "input": 0, "output": 0, "usd": 0.0})
outcomes = defaultdict(int)

with open("usage.jsonl", encoding="utf-8") as file:
    for line in file:
        record = json.loads(line)
        outcomes[record["outcome"]] += 1
        if "input_tokens" not in record:
            continue
        price = USD_PER_MILLION.get(record["model"], USD_PER_MILLION["fake"])
        usd = (record["input_tokens"] * price["input"] + record["output_tokens"] * price["output"]) / 1_000_000
        row = totals[record["student_id"]]
        row["requests"] += 1
        row["input"] += record["input_tokens"]
        row["output"] += record["output_tokens"]
        row["usd"] += usd

print("outcomes:", dict(outcomes))
for student, row in totals.items():
    per_question = row["usd"] / row["requests"]
    print(f"student {student}: {row['requests']} answers, {row['input']} in / {row['output']} out tokens, "
          f"${row['usd']:.4f} (₹{row['usd'] * RUPEES_PER_USD:.2f}), ₹{per_question * RUPEES_PER_USD:.3f} per answer")
```

```bash
$ python cost_report.py
```

Then answer: if 5,000 students each asked as many questions as you did today, what would a month cost? Which lever from the [cost note](/notes/system-design/ai-cost-and-latency/) would you try first?

## Step 9 — Latency under concurrency

`latency_test.py` sends 20 questions at once and measures time to first token and total time from the client side:

```python
import json
import statistics
import time
from concurrent.futures import ThreadPoolExecutor

import requests


def one_question(student_id: int) -> tuple[float, float]:
    started = time.perf_counter()
    first = None
    with requests.post("http://localhost:8000/api/ask", stream=True, timeout=60,
                       json={"student_id": student_id, "question": "What is a load balancer?"}) as response:
        for line in response.iter_lines(decode_unicode=True):
            if line.startswith("event: delta") and first is None:
                first = time.perf_counter()
    return (first or time.perf_counter()) - started, time.perf_counter() - started


with ThreadPoolExecutor(max_workers=20) as pool:
    results = list(pool.map(one_question, range(1000, 1020)))     # 20 different students

ttfts = sorted(r[0] for r in results)
totals = sorted(r[1] for r in results)
print(f"TTFT  p50 {statistics.median(ttfts) * 1000:.0f} ms  max {ttfts[-1] * 1000:.0f} ms")
print(f"total p50 {statistics.median(totals) * 1000:.0f} ms  max {totals[-1] * 1000:.0f} ms")
```

With the practice model, all 20 stream concurrently on one server because FastAPI handles them asynchronously — no thread is blocked while waiting for tokens. Try 200 students. What limits you first with a real provider? (Hint: tokens-per-minute rate limits.)

## Step 10 (optional) — A real model

Only if you have an API key you are permitted to use, with a spending limit set:

```bash
$ pip install anthropic
$ export ANTHROPIC_API_KEY=…          # on the server only — never in index.html
$ MODEL_PROVIDER=anthropic uvicorn app:app --port 8000
```

Ask the same three questions as before and compare TTFT, total time, token counts and cost per answer with the practice model's numbers. Then change `MAX_ANSWER_TOKENS` or the "under 150 words" instruction and observe the effect on total time and output tokens.

## Record your results

| Measurement | Result |
| --- | --- |
| TTFT and total time for one answer (practice model) | |
| Follow-up question with and without history | |
| Response to the question beyond the quota | |
| `usage.jsonl` record after Cancel | |
| Quota counter after a mid-stream failure | |
| Estimated monthly cost for 5,000 students (your usage pattern) | |
| TTFT p50 / max with 20 concurrent questions | |
| (Optional) Real model: TTFT, total time, ₹ per answer | |

### Questions for your report

1. Why does the backend send errors as stream events instead of HTTP error codes once streaming has started?
2. Why is the question counted against the quota **before** calling the model, and refunded on failure, rather than counted after success?
3. History is limited to 6 turns. What breaks for a long tutoring session, and how would you fix it (summaries, compaction, retrieval)?
4. Where in this design would you add retrieval of course notes so answers are grounded in the course material (Module 11)?
5. The `student_id` comes from the request body. Why is that unacceptable in production, and where should it come from?
6. List three things you would add before 5,000 students use this (hint: authentication, prompt caching, monitoring dashboards, safety checks, circuit breaker).

## Clean up

```bash
$ docker rm -f tutor-redis
```

## Extension challenges

1. **Prompt caching:** with a real model, move a long, stable block of course context into the system prompt with caching enabled, and compare `cache_read` usage and cost across repeated questions.
2. **Model routing:** add a tiny classifier that sends greetings and short definitional questions to a cheaper model and everything else to the main model; log which model answered.
3. **Cost-based quota:** replace the question count with a daily rupee budget per student using logged token usage.
4. **Circuit breaker:** wrap the model in the breaker from the [Module 7 lab](/notes/system-design/lab-rate-limiter-circuit-breaker/) and fall back to "the tutor is busy; your question is saved and will be answered by email".
5. **Feedback:** add 👍/👎 buttons that store feedback with the conversation ID and prompt version — the start of an evaluation dataset (Module 12).

## Key takeaways

- Stream responses with server-sent events; measure time to first token and total time separately.
- The model is stateless: your backend owns history, prompts, quotas and logging.
- Handle cancellation and mid-stream errors explicitly; do not charge users for failures.
- Log tokens per request with prompt version and outcome, and turn them into cost per answer.
- A provider-agnostic interface lets you develop for free and switch models by configuration.

**Next module:** Module 11 connects models to your own knowledge and tools — [retrieval-augmented generation](/notes/system-design/retrieval-augmented-generation/), vector databases, hybrid search and reranking, agents and tools, the Model Context Protocol, and agent memory.
