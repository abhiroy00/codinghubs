---
title: Model APIs
description: How applications call language models — the request and response shape of chat-style model APIs, messages and roles, streaming with server-sent events, stop reasons, usage fields, tool calling, errors and rate limits, retries and timeouts, a provider-agnostic client interface, keeping API keys on the server, and hosted vs self-hosted models.
---

## The idea in one sentence

**A model API is an HTTP endpoint where your server sends a request containing instructions and a conversation, and receives the model's reply (all at once or streamed token by token) along with usage information — and building on it well means treating it like any other external dependency: authenticated from the server, rate-limited, retried carefully, monitored, and hidden behind your own interface.**

## A real-life picture: ordering from a central kitchen

A restaurant chain has a central kitchen that cooks for all its outlets. Each outlet sends an **order slip** (the request): the dish, special instructions, the customer's earlier orders. The kitchen sends back the food (the response) and a **bill** (token usage). Busy kitchens limit how many orders each outlet can send per minute (rate limits). Outlets never let customers call the kitchen directly — the outlet places the order and adds its own checks.

## The shape of a chat-style request

Major providers expose similar "messages" APIs. The general shape:

```json
{
  "model": "<model id>",
  "max_tokens": 1024,
  "system": "You are the AI tutor for the System Design course…",
  "messages": [
    { "role": "user", "content": "What is a CDN?" },
    { "role": "assistant", "content": "A CDN keeps copies of your files close to users…" },
    { "role": "user", "content": "How is it different from a cache in Redis?" }
  ]
}
```

- **model**: which model to use (a version identifier — pin it in configuration).
- **system**: your application's instructions ([prompt engineering](/notes/system-design/prompt-engineering/)).
- **messages**: the conversation so far, alternating user and assistant turns. The API is **stateless** — you send the history every time ([tokens and context windows](/notes/system-design/tokens-and-context-windows/)).
- **max_tokens**: the maximum length of the reply.
- Optional: tool definitions, output format schema, reasoning-effort settings, metadata.

## The shape of a response

```json
{
  "id": "msg_…",
  "model": "<model id>",
  "role": "assistant",
  "content": [
    { "type": "text", "text": "Both store copies of data closer to where it is needed, but…" }
  ],
  "stop_reason": "end_turn",
  "usage": { "input_tokens": 412, "output_tokens": 186 }
}
```

- **content** is a list of **blocks**: text, tool-use requests, and (on reasoning models) thinking blocks. Always check each block's type rather than assuming the first block is text.
- **stop_reason** says why generation ended — handle every value:

| Stop reason (typical names) | Meaning | What your code should do |
| --- | --- | --- |
| End of turn | The model finished naturally | Use the answer |
| Max tokens | Hit your `max_tokens` limit | The answer is cut off: raise the limit, ask for a shorter answer, or continue |
| Tool use | The model wants to call a tool | Run the tool, send the result back, call again |
| Stop sequence | Hit one of your stop strings | Expected for some formats |
| Refusal | The model declined for safety reasons | Show a polite message; log it; do not retry blindly |

- **usage** gives token counts (and cache read/write counts when caching is used). **Log these on every call** with the user, feature and prompt version — this is how you track cost and enforce quotas ([AI cost and latency](/notes/system-design/ai-cost-and-latency/)).

## Calling a model from Python

Using the official Anthropic SDK as one concrete example (other providers' SDKs follow the same request–response idea with their own names):

```python
import anthropic

client = anthropic.Anthropic()          # reads the API key from the environment — never hard-code it

response = client.messages.create(
    model="claude-opus-5-5",
    max_tokens=1024,
    system="You are a patient tutor for a system design course. Answer in under 150 words.",
    messages=[{"role": "user", "content": "Explain the difference between a CDN and Redis caching."}],
)

if response.stop_reason == "refusal":
    print("The tutor can't help with that request.")
else:
    answer = "".join(block.text for block in response.content if block.type == "text")
    print(answer)
    print("tokens:", response.usage.input_tokens, "in,", response.usage.output_tokens, "out")
```

## Streaming: showing the answer as it is written

A 500-token answer may take 10+ seconds to generate in full. With **streaming**, the API sends tokens as they are produced, using **server-sent events (SSE)** over a single HTTP response ([long polling, WebSockets and SSE](/notes/system-design/long-polling-websockets-sse/)). The user sees the first words in under a second.

On the wire, a streamed response is a sequence of typed events, for example:

```text
event: message_start            ← metadata, initial usage
event: content_block_start      ← a text (or tool-use) block begins
event: content_block_delta      ← a small piece of text  (many of these)
event: content_block_delta
event: content_block_stop
event: message_delta            ← final stop_reason and output token count
event: message_stop
```

SDKs hide the parsing:

```python
with client.messages.stream(
    model="claude-opus-5-5",
    max_tokens=2048,
    messages=[{"role": "user", "content": "Explain consistent hashing with an Indian example."}],
) as stream:
    for text in stream.text_stream:
        print(text, end="", flush=True)          # forward each piece to the user as it arrives
    final = stream.get_final_message()            # full message with stop_reason and usage

print("\nstop:", final.stop_reason, "| output tokens:", final.usage.output_tokens)
```

Architecture for a web app:

```text
 Browser ──POST /api/ask──► Your backend ──stream──► Model API
    ▲                          │  (auth, quota, prompt building, logging)
    └──── SSE / chunked HTTP ◄─┘  forwards text pieces, then a final "done" event with usage
```

Streaming also needs: proxy buffering disabled for the streaming route, a way to **cancel** generation when the user leaves (stop reading and close the upstream request — you stop paying for unread tokens), and handling of errors that occur **mid-stream** (the HTTP status was already 200). The [Module 10 lab](/notes/system-design/lab-streaming-ai-assistant/) builds this.

## Tool calling (function calling)

You can describe **tools** — functions your application can run — and the model may decide to call them:

```text
 1. You send: question + tool definitions (name, description, JSON schema of arguments)
      tool: get_student_progress(student_id) — "Returns lessons completed and quiz scores"
 2. Model replies: stop_reason = tool use, block = {name: "get_student_progress", input: {...}}
 3. YOUR CODE runs the function (with the logged-in student's ID and permissions — not whatever the model typed)
 4. You send the tool result back in a new request
 5. Model replies with the final answer using the result
```

Key rules:

- **Your code executes tools, not the model.** Validate arguments, enforce authorisation, and never let the model choose whose data to read ([prompt engineering](/notes/system-design/prompt-engineering/) on prompt injection).
- Keep tool descriptions precise; they are part of the prompt.
- Tool calling powers retrieval, agents and the Model Context Protocol (Module 11).

## Errors, rate limits and retries

| Situation | Typical response | What to do |
| --- | --- | --- |
| Invalid request (bad parameter, too many tokens) | 400 | Do not retry; fix the request (log and alert) |
| Authentication failure | 401/403 | Do not retry; check key configuration |
| Rate limit exceeded | 429 (often with a `retry-after` header) | Back off and retry later; reduce concurrency; queue work |
| Provider overloaded or server error | 5xx / overloaded errors | Retry with exponential backoff and jitter, limited attempts |
| Timeout / connection error | — | Retry if safe; for long generations prefer streaming |

Providers rate-limit by **requests per minute** and **tokens per minute** (input and output separately), per organisation or API key. Plan capacity: 2,000 students asking questions in the 15 minutes after a live class can exceed limits. Solutions: per-user quotas in your app ([rate limiting](/notes/system-design/rate-limiting/)), queues for non-interactive work ([message queues](/notes/system-design/message-queues/)), batch APIs for bulk jobs (cheaper, asynchronous), and fallback models.

Official SDKs usually retry rate limits and server errors automatically a couple of times; configure timeouts and retries deliberately, and catch specific error types:

```python
import anthropic

client = anthropic.Anthropic(timeout=60.0, max_retries=2)

try:
    response = client.messages.create(model="claude-opus-5-5", max_tokens=512,
                                      messages=[{"role": "user", "content": "…"}])
except anthropic.RateLimitError:
    ...   # over the provider limit even after retries: tell the user to try again shortly, or queue
except anthropic.APIConnectionError:
    ...   # network problem: fall back or show a temporary error
except anthropic.APIStatusError as error:
    ...   # other HTTP errors: inspect error.status_code; do not retry 4xx client errors
```

Wrap model calls in a [circuit breaker](/notes/system-design/circuit-breaker/) with a fallback (a smaller model, a cached answer, or "the tutor is busy, your question has been saved").

## Keep keys and calls on the server

- **Never put model API keys in a browser or mobile app.** Anyone can extract them and run up your bill. All calls go through your backend.
- Store keys in a secrets manager; use separate keys per environment and feature so you can track and revoke them.
- Your backend adds what the provider cannot: **authentication, per-student quotas, prompt templates, retrieval, safety checks, logging and cost attribution**.

## A provider-agnostic interface

Providers, models and prices change quickly. Keep provider-specific code in one adapter behind your own interface, so the rest of the application does not care which model answered:

```python
from dataclasses import dataclass
from typing import Iterator, Protocol


@dataclass
class ChatResult:
    text: str
    stop_reason: str
    input_tokens: int
    output_tokens: int
    model: str


class ChatModel(Protocol):
    def complete(self, system: str, messages: list[dict], max_tokens: int) -> ChatResult: ...
    def stream(self, system: str, messages: list[dict], max_tokens: int) -> Iterator[str]: ...


class AnthropicChatModel:
    def __init__(self, model: str = "claude-opus-5-5"):
        import anthropic
        self.client = anthropic.Anthropic()
        self.model = model

    def complete(self, system: str, messages: list[dict], max_tokens: int) -> ChatResult:
        response = self.client.messages.create(model=self.model, max_tokens=max_tokens,
                                               system=system, messages=messages)
        text = "".join(block.text for block in response.content if block.type == "text")
        return ChatResult(text, response.stop_reason, response.usage.input_tokens,
                          response.usage.output_tokens, response.model)

    def stream(self, system: str, messages: list[dict], max_tokens: int) -> Iterator[str]:
        with self.client.messages.stream(model=self.model, max_tokens=max_tokens,
                                         system=system, messages=messages) as stream:
            yield from stream.text_stream
```

Another class can implement the same `ChatModel` interface for a different hosted provider or a self-hosted open-weight model. Routing between models ("cheap model for simple questions") then becomes a configuration decision (Module 12 covers AI gateways and routing).

## Hosted APIs vs self-hosted models

| | Hosted model API | Self-hosted open-weight model |
| --- | --- | --- |
| Setup | An API key | GPUs, an inference server (vLLM, TGI, llama.cpp, Ollama for development), scaling, monitoring |
| Cost model | Per token; zero when idle | Per GPU-hour, whether busy or idle; cheaper only at high, steady utilisation |
| Capability | Access to frontier models | Usually smaller or older-generation open models |
| Data control | Data goes to the provider (check retention, region and training-use terms) | Data stays in your infrastructure |
| Operations | Provider handles capacity (within rate limits) | You handle capacity, upgrades and failures |

For a small team with zero extra budget, start with hosted APIs on a tight quota, or a small open model on existing hardware for experiments, and decide with real usage numbers.

## Common mistakes

- **Calling the model API from the browser** with an exposed key.
- **Ignoring `stop_reason`** — showing truncated answers or missing tool calls and refusals.
- **Assuming the first content block is text.**
- **No timeouts, unlimited retries, or retrying 400 errors.**
- **Not logging token usage** per user, feature and prompt version.
- **Non-streaming calls for long answers**, making users stare at a spinner.
- **Letting the model choose tool arguments that control authorisation** (such as another student's ID).
- **Hard-coding one provider everywhere**, making every change a large refactor.

## Interview questions to practise

**1. What does a typical chat model API request contain?**
A model ID, a maximum output length, system instructions, the full conversation as role-tagged messages (the API is stateless), and optionally tool definitions, output schemas and reasoning settings; the response returns content blocks, a stop reason and token usage.

**2. Why stream responses, and how does streaming work?**
Generation is token by token, so full answers take seconds; streaming sends tokens as server-sent events as they are produced, cutting time-to-first-token to under a second. The backend forwards events to the client, handles mid-stream errors and cancels upstream when the user leaves.

**3. How does tool calling work, and what are its security rules?**
The model returns a structured request to call a described function; the application validates the arguments, runs the function with the user's real identity and permissions, returns the result, and the model continues. The model never executes anything itself, and authorisation is enforced in code.

**4. How do you handle provider rate limits during a traffic spike?**
Per-user quotas and app-level rate limiting, backoff with jitter on 429s honouring `retry-after`, queues and batch APIs for non-interactive work, caching, fallback models, and capacity planning against tokens-per-minute limits.

**5. Why put model calls behind your own interface?**
To change providers or models, route between them, add caching, logging, quotas and fallbacks in one place, and test the rest of the application with a fake model — without rewriting business code.

## Key takeaways

- Model APIs are stateless request–response (or streaming) endpoints with content blocks, stop reasons and usage.
- Stream long answers via server-sent events, and handle every stop reason.
- Tools are executed by your code with real authorisation, never by the model.
- Treat the API as an external dependency: timeouts, targeted retries, rate limits, circuit breakers, fallbacks.
- Keep keys on the server and hide providers behind your own interface.

**Next:** what all this costs and how fast it is — [AI cost and latency](/notes/system-design/ai-cost-and-latency/).
