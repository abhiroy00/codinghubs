---
title: "Lab: Set Up Your GenAI Workbench"
description: A hands-on first lab — set up Python with a virtual environment or conda, Jupyter and the GenAI developer stack, check CPU vs GPU, run a small open model locally with Hugging Face and Ollama, make an optional hosted API call with keys kept safely in a .env file, and log tokens, latency and cost for every call.
---

## What you will build

By the end of this lab you will have a **GenAI workbench** on your own laptop and a small script, `ask.py`, that sends the same question to different models and records **answer, tokens, latency and cost** for each:

```text
 ask.py ──► local model (Hugging Face transformers, CPU)      ─┐
        ──► local model (Ollama server)                         ├─► results.csv: model, seconds, tokens, ₹ cost, answer
        ──► hosted API model (optional, needs an API key)     ─┘
```

Everything runs **free** with local models. The hosted API step is optional.

You will use ideas from this module: [tokens and pricing](/notes/generative-ai-masters/tokens-context-and-api-pricing/), [open vs closed models](/notes/generative-ai-masters/model-families-open-vs-closed/) and [hallucinations](/notes/generative-ai-masters/hallucinations-and-responsible-ai/).

## What you need

- A laptop with 8 GB RAM or more (16 GB is more comfortable), Windows, macOS or Linux.
- Python 3.10–3.12 installed (python.org, or Anaconda/Miniconda).
- About 5 GB of free disk space for models.
- About 90 minutes.

## Step 1 — A clean Python environment

Never install AI libraries into your system Python: projects need different versions. Use a **virtual environment**.

**Option A — venv (built into Python):**

```bash
$ mkdir genai-workbench && cd genai-workbench
$ python -m venv .venv
$ source .venv/bin/activate          # Windows PowerShell: .venv\Scripts\Activate.ps1
$ python --version
```

**Option B — conda (popular for data science, manages Python versions too):**

```bash
$ conda create -n genai python=3.11 -y
$ conda activate genai
```

Your prompt now shows `(.venv)` or `(genai)`: anything you install stays inside this environment.

## Step 2 — Install the core stack

Create `requirements.txt`:

```text
transformers>=4.45
torch
accelerate
requests
python-dotenv
pandas
jupyter
```

```bash
$ pip install -r requirements.txt
```

What each library is for:

| Library | Purpose |
| --- | --- |
| `transformers` | Hugging Face library to download and run open models |
| `torch` | PyTorch, the deep-learning engine that runs the models |
| `accelerate` | Helps place models on CPU/GPU efficiently |
| `requests` | Calls HTTP APIs (Ollama and others) |
| `python-dotenv` | Loads secrets from a `.env` file |
| `pandas` | Saves and analyses results |
| `jupyter` | Notebooks for experiments |

## Step 3 — CPU or GPU?

```python
# check_hardware.py
import platform

import torch

print("Python:", platform.python_version())
print("PyTorch:", torch.__version__)
if torch.cuda.is_available():
    print("GPU: NVIDIA", torch.cuda.get_device_name(0))
    print(f"GPU memory: {torch.cuda.get_device_properties(0).total_memory / 1e9:.1f} GB")
elif torch.backends.mps.is_available():
    print("GPU: Apple Silicon (MPS)")
else:
    print("No GPU found — models will run on the CPU (slower, but fine for small models)")
```

```bash
$ python check_hardware.py
```

| Hardware | What you can comfortably run |
| --- | --- |
| CPU only, 8–16 GB RAM | Models up to about 1–3 billion parameters (quantised); fine for learning |
| Apple Silicon 16 GB+ | Quantised 7–8B models with Ollama |
| NVIDIA GPU 8–12 GB | Quantised 7–8B models quickly; small fine-tuning experiments (Module 8) |
| NVIDIA GPU 24 GB+ | Larger models, QLoRA fine-tuning of 7–13B models |

No GPU? Free cloud notebooks such as Google Colab or Kaggle provide GPUs for experiments.

## Step 4 — Run an open model with Hugging Face

```python
# hf_local.py
import time

from transformers import pipeline

generator = pipeline("text-generation", model="Qwen/Qwen2.5-0.5B-Instruct")   # ~1 GB download, runs on CPU

question = "Explain what a token is in two simple sentences."
started = time.perf_counter()
result = generator([{"role": "user", "content": question}], max_new_tokens=80)
seconds = time.perf_counter() - started

print(result[0]["generated_text"][-1]["content"])
print(f"\n{seconds:.1f} s")
```

```bash
$ python hf_local.py
```

The first run downloads the model to your Hugging Face cache (`~/.cache/huggingface`). Notice how long the answer takes on CPU — and that a 0.5-billion-parameter model is fast but sometimes vague or wrong.

## Step 5 — Run models with Ollama

**Ollama** runs quantised open models behind a local API, which is closer to how applications use models. Install it from ollama.com, then:

```bash
$ ollama pull qwen2.5:1.5b
$ ollama run qwen2.5:1.5b "Explain what a token is in two simple sentences."
$ ollama list                                   # models on your machine
```

Ollama now serves an API at `http://localhost:11434` that your Python code can call (Step 7).

## Step 6 (optional) — A hosted API key, kept safe

If you have access to a hosted model API (for example Anthropic's Claude API), create a file named `.env` in the project folder:

```text
ANTHROPIC_API_KEY=paste-your-key-here
```

and a `.gitignore` so it can never be committed:

```text
.env
.venv/
__pycache__/
results.csv
```

Rules for keys:

- **Never** put API keys in code, notebooks you share, screenshots or Git.
- Use a separate key per project, and set a **spending limit** in the provider console.
- If a key leaks, **revoke it immediately** and create a new one.

Install the SDK only if you use this step: `pip install anthropic`.

## Step 7 — One script, several models, measured

`ask.py` sends the same question to every available model and logs the results:

```python
import csv
import os
import time

import requests
from dotenv import load_dotenv

load_dotenv()                                            # reads .env if it exists
QUESTION = "A student asks: what is the difference between generative and discriminative AI? Answer in 3 lines."
USD_TO_INR = 85


def ask_ollama(model: str) -> dict:
    started = time.perf_counter()
    response = requests.post("http://localhost:11434/api/chat", timeout=300, json={
        "model": model, "stream": False,
        "messages": [{"role": "user", "content": QUESTION}],
    })
    response.raise_for_status()
    data = response.json()
    return {"model": f"ollama:{model}", "seconds": time.perf_counter() - started,
            "input_tokens": data.get("prompt_eval_count", 0), "output_tokens": data.get("eval_count", 0),
            "cost_inr": 0.0, "answer": data["message"]["content"]}


def ask_anthropic(model: str, usd_in_per_m: float, usd_out_per_m: float) -> dict:
    import anthropic

    client = anthropic.Anthropic()                       # uses ANTHROPIC_API_KEY from the environment
    started = time.perf_counter()
    response = client.messages.create(model=model, max_tokens=300,
                                      messages=[{"role": "user", "content": QUESTION}])
    usage = response.usage
    cost = (usage.input_tokens * usd_in_per_m + usage.output_tokens * usd_out_per_m) / 1_000_000 * USD_TO_INR
    answer = "".join(block.text for block in response.content if block.type == "text")
    return {"model": model, "seconds": time.perf_counter() - started,
            "input_tokens": usage.input_tokens, "output_tokens": usage.output_tokens,
            "cost_inr": round(cost, 4), "answer": answer}


results = []
try:
    results.append(ask_ollama("qwen2.5:1.5b"))
except requests.RequestException as error:
    print("Ollama not reachable:", error)

if os.environ.get("ANTHROPIC_API_KEY"):
    # prices are illustrative — copy the current ones from the provider's pricing page
    results.append(ask_anthropic("claude-opus-5-5", usd_in_per_m=4.0, usd_out_per_m=20.0))

with open("results.csv", "w", newline="", encoding="utf-8") as file:
    writer = csv.DictWriter(file, fieldnames=["model", "seconds", "input_tokens", "output_tokens", "cost_inr", "answer"])
    writer.writeheader()
    writer.writerows(results)

for row in results:
    print(f"\n=== {row['model']} — {row['seconds']:.1f} s, {row['input_tokens']} in / "
          f"{row['output_tokens']} out tokens, ₹{row['cost_inr']}")
    print(row["answer"])
```

```bash
$ python ask.py
```

## Step 8 — Explore in Jupyter

```bash
$ jupyter notebook
```

In a new notebook, load and compare your results:

```python
import pandas as pd

df = pd.read_csv("results.csv")
df[["model", "seconds", "input_tokens", "output_tokens", "cost_inr"]]
```

Then try:

1. **Change the question** to something with a factual trap, e.g. "Which Indian state has the capital Shimla, and in which year did the first Indian AI model win a Nobel Prize?" Does any model invent the second fact? (There is no such prize.) This is a [hallucination](/notes/generative-ai-masters/hallucinations-and-responsible-ai/).
2. **Ask in Hindi** and compare the token counts with the English question.
3. **Ask for a longer answer** and watch latency grow with output tokens.

## Record your results

| Measurement | Local HF (0.5B) | Ollama (1.5B) | Hosted API (optional) |
| --- | --- | --- | --- |
| Time for one answer (s) | | | |
| Input / output tokens | | | |
| Cost per answer (₹) | 0 | 0 | |
| Answer quality (1–5, your judgement) | | | |
| Did it invent a fact in the trap question? | | | |
| Tokens: English vs Hindi question | | | |

### Questions for your report

1. Which model was fastest, and which gave the best answer? Is the best answer worth the extra time or cost?
2. How many tokens did the Hindi question use compared with English? What does that mean for a Hindi-first product's cost?
3. What would you need to run a 7B model locally? Check your hardware results from Step 3.
4. Why must `.env` never be committed to Git? What would you do if it were?
5. For a college helpdesk bot with 1,000 questions a day, which option would you choose and why?

## Clean up (optional)

```bash
$ ollama rm qwen2.5:1.5b
$ deactivate
```

## Extension challenges

1. Add a second Ollama model (for example a 3B model) and compare quality vs speed.
2. Add streaming to the Ollama call (`"stream": True`) and print tokens as they arrive.
3. Run the same question 5 times on each model and note how much the answers vary.
4. Use Hugging Face's tokenizer to count tokens for the question before sending it.

## Key takeaways

- Use an isolated environment (venv or conda) for every project.
- Small open models run free on a laptop; quality and speed depend on size and hardware.
- Ollama exposes local models through an API, the same pattern used by hosted providers.
- Keep API keys in `.env`, out of Git, with spending limits.
- Measure every call: tokens, latency, cost and quality — this habit drives every later design decision.

**Next module:** Module 2 opens the box — neural networks, embeddings, attention and the transformer architecture behind every LLM.
