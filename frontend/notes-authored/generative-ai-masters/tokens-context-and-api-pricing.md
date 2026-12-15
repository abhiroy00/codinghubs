---
title: Tokens, Context and API Pricing
description: How language models see text as tokens, how byte-pair encoding (BPE) builds a vocabulary with a working toy implementation, why Hindi and code cost more tokens, what a context window is and its trade-offs, and how API pricing, rate limits, tokens per minute and latency work in practice.
---

## The idea in one sentence

**Language models do not read letters or words — they read tokens, which are frequently used chunks of text; every model has a fixed limit on how many tokens it can consider at once (the context window), and every API call is priced and rate-limited by the number of tokens going in and coming out.**

If you understand tokens, you understand why a chatbot forgets the start of a long chat, why a Hindi answer costs more than an English one, and why your API bill jumped when you added "please explain in detail".

## A real-life picture: SMS and shorthand

Old SMS plans charged per 160-character message, so people wrote in shorthand: "gr8", "u", "pls". Common chunks got short codes.

A tokenizer does something similar for a model: it builds a **dictionary of frequent chunks** — whole common words ("the", "student"), word pieces ("ing", "tion", "un") and single characters for rare things. Text is cut into these chunks, and each chunk gets a number (its token ID). The model only ever sees those numbers.

## What tokenization looks like

```text
 Text:     "Students are learning tokenization!"
 Tokens:   ["Students", " are", " learning", " token", "ization", "!"]
 IDs:      [ 72781,      527,    6975,       4037,     2065,     0  ]     (IDs differ for every tokenizer)
```

Notice:

- Spaces are usually **attached to the following word** (" are").
- Common words are **one token**; less common ones are **split into pieces** ("token" + "ization").
- The same text produces **different tokens in different model families** — each model has its own tokenizer.

Rules of thumb for English: **1 token ≈ 4 characters ≈ ¾ of a word**, so 1,000 tokens ≈ 750 words.

## How a tokenizer is built: byte-pair encoding (BPE)

Most modern LLMs use **BPE** or a close relative (WordPiece for BERT, SentencePiece/Unigram for some models). BPE starts from characters (or bytes) and **repeatedly merges the most frequent adjacent pair** into a new token, until the vocabulary reaches a target size (often 32,000 to 200,000 tokens).

A tiny working version to see the idea:

```python
from collections import Counter


def learn_bpe(words: list[str], merges: int) -> list[tuple[str, str]]:
    """Learn BPE merge rules from a list of words (toy version, no bytes or special cases)."""
    corpus = Counter(tuple(word) + ("</w>",) for word in words)     # split words into characters
    rules = []
    for _ in range(merges):
        pairs = Counter()
        for symbols, freq in corpus.items():
            for a, b in zip(symbols, symbols[1:]):
                pairs[(a, b)] += freq
        if not pairs:
            break
        best = max(pairs, key=pairs.get)                               # most frequent adjacent pair
        rules.append(best)
        merged = {}
        for symbols, freq in corpus.items():
            out, i = [], 0
            while i < len(symbols):
                if i < len(symbols) - 1 and (symbols[i], symbols[i + 1]) == best:
                    out.append(symbols[i] + symbols[i + 1])
                    i += 2
                else:
                    out.append(symbols[i])
                    i += 1
            merged[tuple(out)] = merged.get(tuple(out), 0) + freq
        corpus = Counter(merged)
    return rules


words = "low lower lowest newer newest wider widest low low newer".split()
for rule in learn_bpe(words, merges=6):
    print(rule)          # first merges: ('l', 'o'), then ('lo', 'w'), then ('e', 'r') …
```

Frequent pieces like "low", "er" and "est" become single tokens, so new words such as "slowest" can be built from known pieces — no word is ever "unknown", because in the worst case it is spelled out with small pieces or bytes.

## Counting tokens for real

Use the tokenizer of the model you will actually call. For open models, Hugging Face tokenizers are the easiest:

```python
from transformers import AutoTokenizer

tokenizer = AutoTokenizer.from_pretrained("Qwen/Qwen2.5-0.5B-Instruct")

for text in ["Generative AI is changing education.",
             "जनरेटिव एआई शिक्षा को बदल रहा है।",
             "def add(a, b):\n    return a + b"]:
    ids = tokenizer.encode(text)
    print(f"{len(text):3} chars → {len(ids):3} tokens | {tokenizer.convert_ids_to_tokens(ids)[:8]}")
```

Hosted providers offer token-counting endpoints or report exact usage in every API response — always log the reported numbers in production.

### Why some text costs more

| Content | Effect | Why |
| --- | --- | --- |
| **Hindi and other Indic scripts** | Often 2–4× more tokens than the same meaning in English | Tokenizers trained mostly on English have fewer Indic pieces, so words split into many small tokens. Newer tokenizers have improved this, but measure. |
| **Code** | More tokens than prose of the same length | Symbols, indentation and unusual identifiers |
| **Numbers and IDs** | Many tokens | Digit strings split into small groups |
| **JSON** | Pretty-printed JSON wastes tokens on spaces and newlines | Minify when sending data to a model |

Tokenization also explains some famous model quirks: counting letters in a word ("how many r's in strawberry?") or reversing strings is hard because the model sees tokens, not individual letters.

## Special tokens and chat templates

Tokenizers also have **special tokens** that the model learned during training: beginning/end of text, padding, and markers for chat roles. When you send a chat conversation, it is converted into one long token sequence using the model's **chat template**:

```text
 <|system|> You are a helpful tutor. <|end|>
 <|user|> What is a token? <|end|>
 <|assistant|>                                  ← the model continues from here
```

(The exact markers differ by model.) APIs apply the template for you; with open models, use `tokenizer.apply_chat_template(...)` so the format matches what the model was trained on.

## The context window

The **context window** is the maximum number of tokens the model can consider in one request — **input and output together**. Think of it as the model's working desk: everything must fit on it at the same time.

```text
 ┌──────────────────────────── context window ────────────────────────────┐
 │ system instructions │ chat history │ documents / retrieved text │ question │ ← answer is written here →
 └─────────────────────────────────────────────────────────────────────────┘
```

Context sizes have grown from about 2,000 tokens in early GPT-3 models to hundreds of thousands — and even around a million tokens — in current frontier models. But a larger window is not free:

| Trade-off | Explanation |
| --- | --- |
| **Cost** | Every input token is billed on every request. Re-sending a 100-page document with each question multiplies cost. |
| **Latency** | More input means more processing before the first output token appears. |
| **Quality** | Models can miss details buried in very long inputs ("lost in the middle"); a few relevant passages usually beat a huge dump. |
| **Memory and compute** | Attention cost grows with sequence length; serving long contexts needs more GPU memory (Module 2 covers the efficiency tricks). |

The model is also **stateless**: it remembers nothing between API calls. Chat apps "remember" by re-sending previous messages every time — which is why long chats become slow and expensive, and why apps trim or summarise old messages (Module 11).

## API pricing

Hosted model APIs charge **per token**, quoted per million tokens, with **separate prices for input and output**. Output tokens typically cost several times more than input tokens, because they are generated one at a time.

```text
 cost = (input_tokens × input_price + output_tokens × output_price) / 1,000,000
```

Worked example — a study-buddy app (illustrative prices; always check the provider's current price page):

```text
 Each question: 2,500 input tokens (instructions + notes + history), 400 output tokens
 Mid-tier model: $2 per 1M input, $10 per 1M output

 per question = (2,500 × 2 + 400 × 10) / 1,000,000 = $0.009   ≈ ₹0.77
 3,000 students × 10 questions/day = 30,000 questions → $270/day ≈ ₹23,000/day ≈ ₹6.9 lakh/month
```

Same app on a small, cheap model at $0.10/$0.50 per million: **$0.00045 per question — 20× cheaper**. Choosing the right model per task is one of the most important cost decisions you will make.

Ways providers reduce cost:

- **Prompt caching**: repeated identical prompt beginnings (long instructions, the same document) are billed at a large discount.
- **Batch APIs**: non-urgent jobs processed within hours at around half price.
- **Smaller models** for simple tasks.

Module 12 covers cost optimisation in depth.

## Rate limits: RPM and TPM

Providers limit how much you can use per minute, per organisation or API key:

| Limit | Meaning |
| --- | --- |
| **RPM** — requests per minute | How many calls you can make |
| **TPM** — tokens per minute | How many tokens (often input and output counted separately) you can process |
| **Daily or monthly limits / spend caps** | Overall usage ceilings |

Exceeding a limit returns an error (HTTP **429**), often with a `retry-after` hint. Example: with 400,000 TPM and 3,000 tokens per request, you can handle about 133 requests per minute — no matter how many servers you run. Plan for exam-week spikes; queue background work; retry with exponential backoff and jitter.

## Latency: why answers take time

```text
 total time ≈ network + time to first token (reading the input) + output_tokens ÷ tokens_per_second
```

- **Time to first token (TTFT)**: grows with input length and model size.
- **Output speed**: often tens to a hundred-plus tokens per second depending on model and provider.
- A 500-token answer at 50 tokens/second takes about **10 seconds** to finish — which is why apps **stream** tokens to the screen as they are produced.

The cheapest latency fix is usually asking for **shorter answers**.

## A token-budget helper

```python
def estimate_cost_inr(input_tokens: int, output_tokens: int,
                      input_usd_per_m: float, output_usd_per_m: float, usd_to_inr: float = 85.0) -> float:
    usd = (input_tokens * input_usd_per_m + output_tokens * output_usd_per_m) / 1_000_000
    return round(usd * usd_to_inr, 4)


def fits_context(prompt_tokens: int, max_output_tokens: int, context_window: int) -> bool:
    """The answer needs room too: input + reserved output must fit in the window."""
    return prompt_tokens + max_output_tokens <= context_window


print(estimate_cost_inr(2_500, 400, 2.0, 10.0))          # ≈ 0.765 rupees per question
print(fits_context(190_000, 16_000, 200_000))             # False: no room left for a 16k-token answer
```

## Common mistakes

- **Estimating cost from word counts** instead of measuring tokens on real data (especially for Hindi and code).
- **Forgetting the output needs space** in the context window, so answers get cut off.
- **Sending the full chat history forever**, making each message slower and costlier.
- **Pasting whole documents** when a few relevant passages would answer better.
- **Ignoring rate limits** until launch day.
- **Using a frontier model for everything**, including tasks a small model handles well.

## Interview questions to practise

**1. What is a token, and why don't models just use words?**
A token is a frequent chunk of text from the model's vocabulary — a word, word-piece or byte. Sub-word tokens keep the vocabulary manageable, let the model represent any word (including new or misspelled ones) from known pieces, and handle many languages and code.

**2. How does byte-pair encoding work?**
Start with characters or bytes, count adjacent pairs in a training corpus, merge the most frequent pair into a new token, and repeat until the vocabulary reaches the target size; text is then split using the learned merges.

**3. What is a context window, and what are its trade-offs?**
The maximum number of input plus output tokens a model can process in one request. Larger windows allow more documents and history but increase cost, latency and memory, and very long inputs can reduce attention to details.

**4. Why do output tokens cost more than input tokens?**
Input tokens are processed in parallel in one pass, while output tokens are generated one by one, each needing its own forward pass, so they use more compute per token.

**5. Your API returns HTTP 429 during exam week. What do you do?**
It is a rate limit: back off and retry with exponential backoff and jitter honouring `retry-after`, reduce concurrency, queue non-urgent work, cache repeated answers, route simple requests to smaller models, and request higher limits for planned peaks.

## Key takeaways

- Models read tokens (frequent text chunks), not words; ~¾ of an English word per token.
- BPE builds vocabularies by merging frequent pairs; each model family has its own tokenizer.
- Hindi, code, numbers and JSON can cost many more tokens — measure, don't guess.
- The context window holds input and output together; bigger costs more and is not always better.
- Pricing, rate limits (RPM/TPM) and latency are all driven by tokens — design with them in mind.

**Next:** choosing between GPT, Claude, Gemini, Llama, Mistral and others — [model families: open vs closed](/notes/generative-ai-masters/model-families-open-vs-closed/).
