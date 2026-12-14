---
title: What Is a Large Language Model?
description: A clear engineer's explanation of large language models — next-token prediction, neural networks and transformers, attention, pre-training, instruction tuning and reinforcement learning from feedback, reasoning models, what LLMs are good and bad at, hallucination, and how an LLM fits into a system as just another (unusual) component.
---

## The idea in one sentence

**A large language model (LLM) is a very large neural network trained on enormous amounts of text to predict the next piece of text; by repeatedly predicting "what comes next", it can answer questions, write and fix code, summarise, translate and follow instructions — but it is a probabilistic component, not a database of facts or a rule-following program.**

This module begins the AI half of the course. You do not need to train models to design AI systems, just as you do not need to write a database engine to use PostgreSQL. You need a correct mental model of **what the component does, how it fails, and what it costs** — the same questions we asked about every component in Modules 1–9.

## A real-life picture: the student who has read everything

Imagine a student who has read millions of books, websites, code repositories and question papers — but has never left the library. Ask them anything, and they answer fluently in the style of what they read.

- They are **brilliant at patterns**: explaining concepts, writing in any tone, translating, spotting bugs in code that looks like code they have seen.
- They **do not look things up** while answering: they answer from memory, and their memory has a cut-off date.
- When unsure, they may still answer **confidently** — and sometimes wrongly ("hallucination").
- They forget everything between conversations unless you show them your notes again.
- Give them a reference document and clear instructions, and they become far more reliable.

That student is a good picture of an LLM. Most of AI system design (Modules 10–12) is about giving this student the right notes, instructions, tools and checks.

## Next-token prediction: the core mechanism

An LLM works on **tokens** — pieces of words ([tokens and context windows](/notes/system-design/tokens-and-context-windows/)). Given a sequence of tokens, the model outputs a **probability for every possible next token**:

```text
 Input:  "The capital of Maharashtra is"
 Model:   " Mumbai"   0.93
          " Pune"     0.02
          " the"      0.01
          …           (tens of thousands of other tokens with tiny probabilities)
```

Generation is a loop:

```text
 1. Feed the prompt tokens into the model
 2. Get a probability distribution for the next token
 3. Choose one token (most likely, or sampled from the distribution)
 4. Append it to the sequence
 5. Repeat until a stop condition (an end-of-answer token, a length limit)
```

Everything an LLM does — answering, coding, reasoning step by step — emerges from this loop. Two system-design consequences follow immediately:

- **Output is produced token by token**, so long answers take longer, and you can **stream** tokens to the user as they appear ([AI cost and latency](/notes/system-design/ai-cost-and-latency/)).
- **Output is probabilistic**: the same prompt can produce different answers, and the model can choose a plausible but wrong continuation.

## Inside the model: neural networks and transformers

### Neural networks in one paragraph

A neural network is a huge mathematical function with **parameters** (also called weights) — numbers that are adjusted during training. Modern LLMs have billions to trillions of parameters. Training means showing the network examples and nudging every parameter slightly so that its predictions get a little better, billions of times over.

### Embeddings: turning tokens into numbers

The first layer turns each token into a **vector** — a list of hundreds or thousands of numbers — where tokens with related meanings end up with related vectors. The same idea, applied to whole sentences and documents, powers semantic search and RAG ([embeddings](/notes/system-design/embeddings/)).

### The transformer and attention

Almost all modern LLMs use the **transformer** architecture (introduced in 2017 in the paper *Attention Is All You Need*). Its key idea is **attention**: when processing each token, the model looks at all the other tokens in the context and decides **how much each one matters** for understanding this one.

```text
 "The student submitted the assignment late because she was ill."
                                                     ▲
   When processing "she", attention weights are high on "student" and low on "assignment".
```

A transformer stacks dozens of layers of attention and other operations. Lower layers capture grammar and local patterns; higher layers capture meaning, facts and relationships. Attention over the whole context is what lets an LLM use a long document you paste in — and it is also why cost grows with context length.

## How an LLM is trained

| Stage | What happens | Result |
| --- | --- | --- |
| **1. Pre-training** | Predict the next token on a vast, diverse text corpus (web pages, books, code, papers) | A *base model* that knows language, facts and patterns, but just continues text — ask it a question and it might write more questions |
| **2. Instruction tuning (supervised fine-tuning)** | Train on examples of instructions and high-quality responses | A model that follows instructions and answers helpfully |
| **3. Preference training** (reinforcement learning from human or AI feedback, constitution-based methods) | Humans or models compare responses; the model is trained to prefer better, safer, more honest ones | An assistant that is more helpful, refuses harmful requests, and admits uncertainty more often |
| **4. Reasoning training** (for "thinking" models) | Reinforcement learning on tasks with checkable answers (maths, code, logic) | Models that work through problems step by step before answering |

Pre-training costs enormous amounts of compute and data, which is why only a few organisations train frontier models. Application teams **use** models through APIs or run open-weight models ([model APIs](/notes/system-design/model-apis/)).

### Knowledge cut-off

The model's built-in knowledge stops at its training data's **cut-off date**. It does not know about yesterday's exam schedule, your course catalogue or your company's policies unless you **provide that information in the prompt** — usually by retrieving it from your own data (retrieval-augmented generation, Module 11).

## "Thinking" or reasoning models

Newer models can spend extra tokens **reasoning internally** before giving the final answer — working through a problem, checking intermediate results, planning tool use. Providers expose controls for how much effort the model spends.

- ✔ Much better at multi-step maths, code, planning and complex analysis.
- ✘ More tokens and more time per answer — more **latency and cost**.

A design decision appears: use deeper reasoning for hard tasks (debugging a student's program, grading a long answer) and lighter settings for simple ones (classifying a support ticket, a quick definition).

## What LLMs are good and bad at

| Good at | Weak at (without help) |
| --- | --- |
| Explaining concepts at different levels | Exact arithmetic on large numbers (use a calculator tool or code) |
| Summarising, rewriting, translating | Facts after the cut-off or private data (provide them via retrieval) |
| Writing and reviewing code | Guaranteeing correctness (run tests; verify) |
| Extracting structure from messy text (forms, emails, PDFs) | Remembering previous conversations (store and resend history) |
| Classifying and routing (intent, sentiment, topic) | Long chains of exact steps without checking (use tools, code, validation) |
| Following detailed instructions and formats | Knowing when it does not know (ask it to say so; ground it in sources) |
| Brainstorming, drafting, tutoring | Strict determinism (same input can give different outputs) |

## Hallucination

A **hallucination** is a fluent, confident output that is false or unsupported — an invented citation, a wrong API name, a made-up policy. It happens because the model generates **plausible** text, not **verified** text.

Ways to reduce it (covered in depth in Modules 11 and 12):

- **Grounding**: give the model the relevant source documents and instruct it to answer only from them, citing passages.
- **Allowing "I don't know"**: explicitly permit and encourage it.
- **Tools**: let the model look things up, run code or query a database instead of guessing.
- **Structured outputs and validation**: check outputs against schemas and business rules.
- **Evaluation**: measure hallucination rates on test sets before and after changes.

For an AI mentor on a learning platform, this means answering from **approved course material**, showing which lesson an answer came from, and saying "I'm not sure — ask your mentor" when the material does not cover the question.

## An LLM as a system component

Treat the model like any other dependency in your architecture — with some unusual properties:

| Property | Ordinary service (e.g. a database) | LLM |
| --- | --- | --- |
| Output | Deterministic, exact | Probabilistic, natural language (or structured if requested) |
| Latency | Milliseconds | Hundreds of milliseconds to many seconds; grows with output length |
| Cost | Mostly fixed infrastructure | Per token, every request |
| Failure modes | Errors, timeouts | Errors, timeouts **and** confident wrong answers, refusals, format drift |
| Testing | Unit tests with exact assertions | Evaluation sets, graders, monitoring of quality over time |
| Security | SQL injection etc. | Prompt injection, data leakage, harmful output |

So all the patterns from this course apply — timeouts, retries, [circuit breakers](/notes/system-design/circuit-breaker/), [rate limiting](/notes/system-design/rate-limiting/), caching, queues for slow work, monitoring — plus new ones: prompt design, grounding, evaluation and guardrails.

```text
 User ─► App backend ─► (auth, rate limits, quotas)
                       ─► build prompt: instructions + user question + retrieved course content
                       ─► LLM API (streamed)
                       ─► validate output (format, safety, citations)
                       ─► stream to user, log tokens, cost and quality signals
```

## Model types you will choose between

- **Frontier proprietary models** via API: most capable, pay per token, data leaves your infrastructure (check the provider's retention and privacy terms).
- **Smaller, faster models** from the same providers: cheaper and quicker for simple tasks.
- **Open-weight models** (run yourself or via hosting providers): more control and data locality, but you operate GPUs, scaling and updates.
- **Specialised models**: embeddings, speech-to-text, text-to-speech, image understanding, rerankers.

Good AI systems often use **several models** — a small fast one for routing and simple answers, a capable one for hard questions, an embedding model for search (Module 12 covers routing). Keep your code **provider-agnostic** behind an interface so you can switch.

## Common misconceptions

- **"The model looks things up on the internet."** Not unless you give it a search tool.
- **"It remembers our last chat."** Only if your application sends the history again (or uses a memory feature you built).
- **"It learns from my users' questions automatically."** Using a model through an API does not change the model's weights; check the provider's data policy for training use.
- **"Bigger is always better."** Smaller models are often good enough, much faster and far cheaper for narrow tasks.
- **"If the answer sounds confident, it is correct."** Fluency is not accuracy.
- **"Prompting is magic words."** Good prompts are clear specifications with context and examples ([prompt engineering](/notes/system-design/prompt-engineering/)).

## Interview questions to practise

**1. How does an LLM generate text?**
It converts the input into tokens, computes a probability distribution over the next token using a transformer network, selects a token, appends it, and repeats until a stop condition — so output is generated token by token and is probabilistic.

**2. What is attention, in simple terms?**
A mechanism by which, for each token, the model weighs how relevant every other token in the context is, letting it combine information from anywhere in the input — the reason transformers handle long-range dependencies and long documents.

**3. Why do LLMs hallucinate, and how do you reduce it in a product?**
They generate plausible continuations rather than retrieving verified facts, and their knowledge is frozen at a cut-off. Reduce it by grounding answers in retrieved sources with citations, allowing "I don't know", using tools for facts and calculations, validating outputs, and measuring with evaluations.

**4. What changes when you add an LLM to a system's architecture?**
A slow, costly, probabilistic dependency: you need streaming, timeouts, retries, rate limits and per-user quotas, cost monitoring, prompt and context management, output validation, safety guardrails, and evaluation-based quality monitoring instead of exact tests.

**5. When would you choose a smaller model over a frontier model?**
For narrow, high-volume or latency-sensitive tasks — classification, extraction, routing, short answers — where evaluation shows the smaller model is good enough, saving cost and time; reserve frontier models for complex reasoning.

## Key takeaways

- An LLM predicts the next token repeatedly; everything else emerges from that loop.
- Transformers use attention over the whole context; training adds instruction-following and preferences on top of pre-training.
- Models have knowledge cut-offs, no memory between calls, and can hallucinate confidently.
- Treat the model as a slow, costly, probabilistic dependency with new failure modes.
- Ground, constrain, validate and evaluate — and keep the design provider-agnostic.

**Next:** the unit everything in AI systems is measured in — [tokens and context windows](/notes/system-design/tokens-and-context-windows/).
