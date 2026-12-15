---
title: Foundation Models and RLHF
description: What foundation models are and why they work, the GPT vs BERT paradigms, the three ways to use a model — prompting, fine-tuning and pre-training — and how chat assistants are shaped with instruction tuning, RLHF and related alignment methods.
---

## The idea in one sentence

**A foundation model is one very large model trained once on a huge, broad dataset so that it learns general knowledge and skills — and can then be adapted to thousands of different tasks by prompting it, fine-tuning it, or building applications around it, instead of training a new model for every task.**

## A real-life picture: the MBBS graduate

An MBBS graduate spends years learning **general medicine**: anatomy, physiology, pharmacology, thousands of cases. That broad training is expensive and slow — but afterwards, the same doctor can:

- answer a quick question at a clinic (**prompting** — just ask),
- specialise in cardiology with a few more years of focused training (**fine-tuning**),
- or, very rarely, a medical college designs a brand-new curriculum from scratch (**pre-training a new model**).

Nobody re-teaches a cardiologist basic biology. Foundation models work the same way: the expensive general learning happens once, and everyone builds on top of it.

## Before foundation models

Until around 2018, the normal approach was **one model per task**: a sentiment model, a separate translation model, a separate question-answering model — each needing its own labelled dataset, often tens of thousands of examples, and its own training. Small companies could rarely afford good AI for niche tasks.

Foundation models flipped this: **one general model, many tasks**, often with zero or a handful of examples.

## Why foundation models work

1. **Self-supervised learning at scale.** The training signal comes from the data itself — "predict the next word" or "fill in the missing word" — so no human labelling is needed for trillions of words.
2. **Broad data.** Books, websites, code, scientific papers and conversations expose the model to grammar, facts, reasoning patterns, programming and many languages.
3. **Scale.** Larger models trained on more data with more compute became predictably better (scaling laws, Module 2), and showed abilities like translation, summarisation and simple reasoning without being trained on those tasks specifically.
4. **Transfer.** Knowledge learned for one purpose helps with others: learning to predict code helps with logical step-by-step text; learning many languages helps with translation.

The term "foundation model" was popularised by a Stanford report in 2021 to describe this pattern: models that are a **foundation** for many applications — which also means their flaws (biases, errors) spread into everything built on them.

## GPT vs BERT: two paradigms

Both are transformers, but they were trained differently and are good at different things.

| | BERT-style (encoder) | GPT-style (decoder) |
| --- | --- | --- |
| Training task | **Masked language modelling**: hide ~15% of words and predict them using words on *both* sides | **Causal language modelling**: predict the *next* word using only the words before it |
| Reads text | Bidirectionally (whole sentence at once) | Left to right |
| Strong at | Understanding: classification, search, extracting entities, sentence similarity | Generating: chat, writing, code, summarisation |
| Typical use today | Embeddings, classifiers, rerankers (Module 5) | Chat assistants, agents, content generation |
| Examples | BERT, RoBERTa, DeBERTa | GPT series, Llama, Claude, Gemini, Mistral |

```text
 BERT:  "The [MASK] submitted the assignment on time."   → predict [MASK] = "student"  (looks both ways)
 GPT:   "The student submitted the"                      → predict next = "assignment" (looks only back)
```

A third family, **encoder–decoder** models (T5, BART), reads the full input with an encoder and writes output with a decoder — natural for translation and summarisation. Module 2 compares all three.

Why did GPT-style models win the "general assistant" race? Because **next-token prediction is a universal task**: any question, instruction or document can be framed as "continue this text", and generating text is exactly what users want from an assistant.

## Three ways to use a foundation model

| Approach | What you do | Cost and effort | When to use |
| --- | --- | --- | --- |
| **Prompting** | Write instructions and examples in the input; the model's weights do not change | Lowest — minutes to start | Most applications; always try first |
| **Fine-tuning** | Continue training the model on your own examples so it adapts its behaviour | Medium — needs data, GPUs or a provider's fine-tuning API | Consistent style or format, a narrow specialised task, smaller/cheaper model for one job |
| **Pre-training** | Train a model from scratch on a huge corpus | Enormous — millions of dollars, specialised teams | Almost never for application builders; done by model labs |

Between prompting and fine-tuning sits **retrieval-augmented generation (RAG)** — giving the model the right documents at question time — which is usually the best way to add **knowledge** (Module 6). A useful rule:

- Need the model to **know** your facts? → **RAG**.
- Need the model to **behave** in a specific way consistently? → **better prompts**, then **fine-tuning**.
- Need a **new model**? → you are probably a research lab.

Module 8 covers fine-tuning methods such as LoRA and QLoRA that make adaptation affordable.

## From base model to chat assistant

A freshly pre-trained "base" model is a superb text continuer, but not a helpful assistant. Ask it "What is the capital of France?" and it might continue with more quiz questions, because that is what text on the internet often looks like. Turning it into an assistant takes extra training stages:

```text
 1. Pre-training            2. Supervised fine-tuning (SFT)       3. Preference training (RLHF and friends)
 next-token prediction  ─►  learn from high-quality         ─►   learn which answers people prefer:
 on trillions of tokens     instruction → response examples       more helpful, honest and harmless
 (base model)               written by people                     (chat assistant)
```

### Stage 2: Supervised fine-tuning (instruction tuning)

Human writers create thousands of examples of good behaviour:

```json
{"instruction": "Explain recursion to a 12-year-old.", "response": "Imagine a set of Russian dolls…"}
{"instruction": "Summarise this email in two bullet points: …", "response": "- The meeting moved to Friday\n- Bring the Q3 report"}
```

Training on these teaches the format: read an instruction, produce a direct, useful answer.

### Stage 3: RLHF — Reinforcement Learning from Human Feedback

Writing perfect answers for everything is impossible, but **comparing** two answers is easy for a human. RLHF uses that:

```text
 a) For a prompt, the model writes several answers.
 b) Human raters rank them: Answer B > Answer A > Answer C.
 c) A REWARD MODEL is trained to predict these human preferences (a score for any answer).
 d) The assistant model is optimised (classically with the PPO algorithm) to produce answers
    the reward model scores highly — while a penalty keeps it from drifting too far from its
    original behaviour.
```

This is how assistants learned to be more helpful, admit uncertainty more often, follow formatting requests and refuse clearly harmful requests. OpenAI's InstructGPT work (2022) showed that a much smaller RLHF-trained model could be preferred by people over a far larger base model.

### Newer alignment methods

- **Constitutional AI / RLAIF** (introduced by Anthropic): instead of human ratings for every comparison, the model critiques and revises answers against a written set of principles (a "constitution"), and AI feedback guides training — scaling oversight while keeping the principles explicit.
- **DPO (Direct Preference Optimisation)** and related methods: learn directly from preference pairs without training a separate reward model or running reinforcement learning — simpler and cheaper; widely used for open models (Module 8).
- **Reasoning training**: reinforcement learning on tasks with checkable answers (maths, code) to make models better at thinking step by step before answering.

### What alignment does — and does not — do

It shapes **behaviour**: tone, helpfulness, refusals, honesty about uncertainty. It does **not** add new knowledge or guarantee correctness. A well-aligned model can still be wrong; it is just more likely to say "I'm not sure".

## Using a foundation model in code (a first look)

All three major usage styles start the same way: send text to the model, get text back. A minimal example with the Hugging Face `transformers` library, running a small open model locally:

```python
from transformers import pipeline

# A small instruction-tuned open model so it runs on a laptop CPU (first run downloads the weights)
generator = pipeline("text-generation", model="Qwen/Qwen2.5-0.5B-Instruct")

messages = [{"role": "user", "content": "In two sentences, what is a foundation model?"}]
result = generator(messages, max_new_tokens=80)
print(result[0]["generated_text"][-1]["content"])
```

Hosted models (Claude, GPT, Gemini) are used through their APIs instead — Module 4 covers those in detail. Small local models are great for learning and privacy; frontier hosted models are far more capable.

## Risks that come with foundation models

- **Homogenisation**: thousands of apps share the same base model, so its biases and blind spots spread everywhere.
- **Opacity**: training data is enormous and often undisclosed; it is hard to know exactly what the model learned.
- **Hallucination**: fluent text is not the same as true text ([hallucinations and responsible AI](/notes/generative-ai-masters/hallucinations-and-responsible-ai/)).
- **Cost and concentration**: only a few organisations can afford to pre-train frontier models.

## Common mistakes

- **Fine-tuning to add facts** that change often, instead of using RAG.
- **Assuming a base model behaves like a chat model** (it continues text; it does not follow instructions reliably).
- **Thinking RLHF makes a model truthful** — it improves behaviour, not knowledge.
- **Skipping prompting** and jumping straight to expensive training.

## Interview questions to practise

**1. What is a foundation model?**
A large model pre-trained with self-supervised learning on broad data that can be adapted to many downstream tasks through prompting, retrieval or fine-tuning, instead of training a separate model per task.

**2. Compare BERT and GPT training objectives.**
BERT uses masked language modelling — predicting hidden words using context from both sides — which suits understanding tasks. GPT uses causal language modelling — predicting the next token from previous tokens only — which suits generation.

**3. When would you prompt, use RAG, fine-tune or pre-train?**
Prompt first for most tasks; use RAG to give the model up-to-date or private knowledge; fine-tune for consistent behaviour, style or a narrow task (or to make a smaller model good enough); pre-train only if you are building a new foundation model.

**4. Explain RLHF in simple steps.**
Generate several answers per prompt, have humans rank them, train a reward model to predict those rankings, then optimise the language model to produce answers the reward model scores highly while staying close to its original behaviour.

**5. Does alignment make a model factually correct?**
No. Alignment improves helpfulness, tone, refusals and honesty about uncertainty, but factual accuracy depends on the model's knowledge and on grounding techniques such as retrieval and verification.

## Key takeaways

- Foundation models are trained once on broad data and adapted to many tasks.
- BERT-style encoders excel at understanding; GPT-style decoders excel at generation.
- Prompt first, add knowledge with RAG, change behaviour with fine-tuning; pre-training is for model labs.
- Chat assistants come from pre-training + instruction tuning + preference training (RLHF, Constitutional AI, DPO).
- Alignment shapes behaviour, not truth.

**Next:** the unit every model reads and every bill is measured in — [tokens, context windows and API pricing](/notes/generative-ai-masters/tokens-context-and-api-pricing/).
