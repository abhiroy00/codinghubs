---
title: Tokens and Context Windows
description: The unit every AI system is measured in — what tokens are, how tokenisation works and why Hindi and code cost differently, counting tokens before sending, the context window and what fills it, input vs output tokens, managing long conversations and documents, truncation, summarisation, retrieval and caching.
---

## The idea in one sentence

**Language models read and write text as tokens — small pieces of words — and the context window is the maximum number of tokens (your instructions, the conversation, any documents, and the answer) that the model can handle in a single request; tokens are also how you are billed and a major driver of latency.**

## A real-life picture: the exam answer sheet

An examination gives you a question paper and a fixed number of answer sheets. Everything has to fit: the question, any reference material you are allowed to bring, your rough work and your answer. If you write too much rough work, you run out of space for the answer. If you bring too much reference material, there is no room to write.

The **context window** is the stack of sheets. The **tokens** are the words written on them. Good AI system design is largely about deciding **what deserves space on those sheets**.

## What a token is

A **tokeniser** splits text into pieces from a fixed vocabulary (often 50,000–200,000 entries). Common words are single tokens; rare words are split into several pieces; spaces and punctuation are usually part of tokens.

```text
 "System design is fun"           → ["System", " design", " is", " fun"]             4 tokens
 "Microservices"                  → ["Micro", "services"]                             2 tokens
 "unbelievably"                   → ["un", "believ", "ably"]                          3 tokens
 "प्रणाली डिज़ाइन"                    → many more tokens per word (depends on the tokeniser)
```

(Exact splits differ between model families; these are illustrative.)

Rules of thumb for **English** text:

- 1 token ≈ 4 characters ≈ ¾ of a word.
- 100 tokens ≈ 75 words; 1,000 tokens ≈ a page and a half of prose.
- A 300-page book ≈ 100,000–150,000 tokens.

But be careful:

| Content | Why token counts differ |
| --- | --- |
| **Hindi, Marathi, Tamil and other Indic scripts** | Often several tokens per word because the vocabulary has fewer entries for these scripts — the same sentence can cost 2–4× more tokens than in English. Newer tokenisers are improving this. |
| **Code** | Indentation, symbols and identifiers split into many tokens; minified JSON is cheaper than pretty-printed |
| **Numbers, IDs, URLs** | Long digit strings and random IDs split into many small tokens |
| **Different model families** | Different tokenisers produce different counts for the same text — re-measure when you switch models |

**Never estimate costs for production from word counts alone.** Count tokens with the provider's tokenizer or token-counting endpoint, on your real data.

## Counting tokens before you send

Most providers offer a way to count tokens for a request before running it. With the Anthropic Python SDK, for example:

```python
import anthropic

client = anthropic.Anthropic()

count = client.messages.count_tokens(
    model="claude-opus-5-5",
    system="You are a patient tutor for a system design course.",
    messages=[{"role": "user", "content": "Explain consistent hashing with an example."}],
)
print(count.input_tokens)
```

After a real request, the response reports the actual usage (`input_tokens`, `output_tokens`, and cache-related fields), which you should **log for every call** — it is the basis of cost tracking and quotas ([AI cost and latency](/notes/system-design/ai-cost-and-latency/)).

## Input tokens and output tokens

| | Input tokens | Output tokens |
| --- | --- | --- |
| What | Everything you send: system instructions, conversation history, documents, tool definitions, images (converted to tokens) | Everything the model generates, including any internal reasoning tokens on thinking models |
| Price | Lower per token | Typically **4–5× more expensive** per token |
| Latency | Processed in parallel — relatively fast | Generated one at a time — **output length dominates response time** |
| You control it by | Choosing what to include | Instructions about length and format, the maximum-tokens limit, reasoning effort settings |

Example: a question with 3,000 input tokens and a 500-token answer. If input costs $4 per million tokens and output $20 per million (illustrative prices — always check current pricing):

```text
 input:  3,000 × $4  / 1,000,000 = $0.012
 output:   500 × $20 / 1,000,000 = $0.010
 total ≈ $0.022 per question  →  ₹1.8 per question; 20,000 students × 10 questions/day ≈ ₹3.6 lakh/day
```

Numbers like these are why token budgets, caching and model choice are **architecture decisions**, not afterthoughts.

## The context window

The **context window** is the maximum total of input + output tokens in one request. Current frontier models offer windows of hundreds of thousands to around a million tokens; smaller models often have less.

What competes for space in a typical AI tutor request:

```text
 ┌─────────────────────── context window ───────────────────────┐
 │ System instructions (role, rules, format)          ~1,000     │
 │ Tool definitions (search course, get progress)     ~1,500     │
 │ Retrieved course material (5 relevant passages)    ~4,000     │
 │ Conversation history (last 10 turns)               ~3,000     │
 │ The student's new question                           ~100     │
 │ ── space reserved for the answer (max tokens) ──   ~2,000     │
 └───────────────────────────────────────────────────────────────┘
```

Key points:

- **The model is stateless.** It only "remembers" what is in the context window of the current request. Your application must send the history every time.
- **The output needs room too.** You set a **maximum output tokens** value; if the answer reaches it, generation stops mid-sentence (the response's stop reason tells you this happened).
- **Bigger is not free.** Every input token costs money and adds processing time, even when the window is huge.
- **Quality can drop with very long contexts.** Models can miss details buried in the middle of very long inputs. Relevant, well-organised context beats "paste everything".

## Strategies for long conversations

A tutoring conversation can run for hours. Options when history grows:

| Strategy | How | Trade-off |
| --- | --- | --- |
| **Sliding window** | Keep only the last N turns | Simple; forgets early details |
| **Summarisation** | Periodically replace older turns with a model-written summary | Keeps key facts; summary can lose nuance; costs an extra call |
| **Server-side compaction** | Some providers can automatically summarise earlier context when the conversation nears a threshold | Less code; follow the provider's rules for passing compaction results back |
| **Retrieval over history** | Store past turns in a searchable store and retrieve relevant ones | Scales to very long histories; more infrastructure (Module 11) |
| **Structured memory** | Extract durable facts ("student is preparing for interviews in March", "prefers Hindi explanations") into a profile included each time | Compact and useful; needs care for privacy and correctness |

A simple sliding window with a token budget:

```python
def fit_history(messages: list[dict], budget_tokens: int, count) -> list[dict]:
    """Keep the most recent turns that fit within the budget. `count` returns the tokens of one message."""
    kept, used = [], 0
    for message in reversed(messages):
        tokens = count(message)
        if used + tokens > budget_tokens:
            break
        kept.append(message)
        used += tokens
    kept.reverse()
    while kept and kept[0]["role"] != "user":      # conversations must start with a user turn
        kept.pop(0)
    return kept
```

## Strategies for long documents

A 400-page textbook or a year of course content does not belong in every request.

- **Retrieve, do not paste**: split documents into chunks, embed them, and include only the most relevant chunks for each question ([embeddings](/notes/system-design/embeddings/); retrieval-augmented generation in Module 11).
- **Map-reduce summarisation**: summarise each chapter separately (in parallel), then summarise the summaries.
- **Hierarchical context**: include a short outline of the whole course plus the detailed text of the current lesson.
- **Cache stable prefixes**: when many requests share the same long instructions or reference text, providers can **cache** that prefix so repeated requests are cheaper and faster (next section).

## Prompt caching: reusing the same prefix

Many requests begin with the same content — the system instructions, tool definitions, or the full text of the lesson a student is studying. With **prompt caching**, the provider stores the processed form of a prefix so that later requests starting with **exactly the same tokens** read it from cache, at a fraction of the input price and with lower latency.

Design rules that follow:

1. **Put stable content first** (instructions, tools, reference material), and **variable content last** (the user's question, timestamps).
2. **Do not put changing values** (the current time, a request ID) inside the stable prefix — any change invalidates the cache for everything after it.
3. **Check the usage fields** in responses to confirm cache reads are actually happening.

## Images, audio and files

Multimodal models accept images and documents, which are converted to tokens too — an image might cost hundreds to a few thousand tokens depending on its size. Downscale images to what the task needs; extract text from PDFs where layout does not matter.

## Common mistakes

- **Estimating cost from word counts** instead of measuring tokens on real data, especially for Indic languages and code.
- **Forgetting the output needs space** and hitting the maximum-tokens limit, truncating answers.
- **Sending the entire conversation forever** until requests fail or become slow and expensive.
- **Pasting whole documents** when a few retrieved passages would answer better.
- **Breaking the prompt cache** with timestamps or randomly ordered content at the start of the prompt.
- **Not logging token usage per request, user and feature.**
- **Assuming a huge context window means the model uses all of it equally well.**

## Interview questions to practise

**1. What is a token and why does it matter for system design?**
A token is a piece of text from the model's vocabulary — roughly ¾ of an English word. Pricing, latency, context limits and rate limits are all measured in tokens, so token counts drive cost estimates, quotas and architecture choices.

**2. Why are output tokens more expensive and slower than input tokens?**
Input tokens are processed in parallel in one pass, while output tokens are generated one at a time, each requiring a forward pass through the model; providers price output higher to reflect that compute.

**3. How would you handle a tutoring chat that grows to thousands of turns?**
Keep a token budget: send recent turns verbatim, replace older ones with a running summary or provider compaction, extract durable facts into a structured memory, and retrieve relevant older turns when needed.

**4. Your Hindi-language assistant costs three times more than the English one. Why, and what can you do?**
The tokeniser represents Indic scripts with more tokens per word. Measure with real data, choose models with more efficient tokenisers for those languages, keep instructions in compact English, trim retrieved context, cache stable prefixes and control answer length.

**5. How does prompt caching influence how you order a prompt?**
Caching works on exact prefixes, so stable content (instructions, tool definitions, reference material) goes first and variable content (the user's message, timestamps) last; anything that changes early in the prompt invalidates the cache for everything after it.

## Key takeaways

- Tokens are the unit of cost, latency, limits and quotas; measure them, do not guess.
- Indic languages, code and IDs can cost many more tokens than English prose.
- Output tokens are pricier and slower; control answer length and reserve space for it.
- The context window holds instructions, tools, documents, history and the answer — curate it.
- Use sliding windows, summaries, retrieval and prompt caching for long conversations and documents.

**Next:** how meaning is turned into numbers for search — [embeddings](/notes/system-design/embeddings/).
