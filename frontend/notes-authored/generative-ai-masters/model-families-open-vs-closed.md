---
title: Model Families, Open vs Closed
description: A practical map of today's major model families — GPT, Claude, Gemini, Llama, Mistral, Phi, Qwen, DeepSeek and others — how to compare models, what "open weights" really means, licences, and how to choose between closed APIs and self-hosted open models on privacy, cost, quality and customisation.
---

## The idea in one sentence

**Today's language models come from a handful of model families — some available only through a company's API ("closed"), others whose weights you can download and run yourself ("open-weight") — and choosing between them is a trade-off between capability, cost, privacy, control and effort.**

Model names change every few months. Instead of memorising version numbers, learn **how to compare** models — that skill stays useful as the list changes.

## A real-life picture: taxi, rental car or your own car

- **Closed API models** are like booking a **taxi**: you pay per ride, the company maintains the car and the driver is excellent, but you go where their rules allow and your trip data passes through them.
- **Hosted open models** (an open model served by a cloud provider) are like a **rental car**: more control, still someone else's garage.
- **Self-hosted open models** are **owning your car**: full control and privacy, no per-ride fee — but you pay for the car, fuel, servicing and parking, even on days you do not drive.

None is "best". A college trip to the airport, a daily office commute and a cross-country move need different choices.

## The major model families (2026 snapshot)

| Family | Organisation | Access | Known for |
| --- | --- | --- | --- |
| **GPT** and "o"-series reasoning models | OpenAI | Closed API (plus some open-weight releases) | The model family behind ChatGPT; broad capability, large ecosystem |
| **Claude** | Anthropic | Closed API (also via major clouds) | Strong writing, coding and long-document work; focus on safety research |
| **Gemini** | Google | Closed API (also Gemma open models) | Native multimodality (text, image, audio, video), very long context, Google ecosystem |
| **Llama** | Meta | Open weights under Meta's licence | The most widely used open-weight family; huge fine-tuning community |
| **Mistral / Mixtral** | Mistral AI (France) | Mix of open-weight and API models | Efficient models; popularised open Mixture-of-Experts |
| **Phi** | Microsoft | Open weights | Small models trained on high-quality data; good for on-device use |
| **Qwen** | Alibaba | Open weights (many sizes) | Strong multilingual and coding models across many sizes |
| **DeepSeek** | DeepSeek | Open weights | Efficient training; strong reasoning and coding open models |
| **Gemma** | Google | Open weights | Small, efficient open models from Gemini research |

Each family releases several **sizes and tiers** — for example a large flagship model, a balanced mid-size model and a small fast one — plus specialised variants (reasoning, coding, vision, embeddings). The course brochure names earlier generations such as GPT-4o, Claude 3, Gemini 1.5, Llama 3, Mistral and Phi-3; newer generations replace them regularly, so always check the provider's current model list.

## How to compare models

| Dimension | What to check | How |
| --- | --- | --- |
| **Quality on your task** | Does it answer *your* questions well? | Build a small test set of 30–100 real examples and compare outputs — public leaderboards are only a starting point |
| **Reasoning / coding / writing** | Strengths differ by family and tier | Task-specific benchmarks and your own tests |
| **Context window** | How much text fits in one request | Provider documentation |
| **Multimodality** | Images, audio, video, documents? | Provider documentation |
| **Languages** | Hindi, Tamil, Bengali, Hinglish quality? | Test with your users' real messages |
| **Speed** | Time to first token, tokens per second | Measure from your region |
| **Cost** | Price per million input/output tokens | Price page; compute cost per completed task |
| **Tool use and structured output** | Reliable function calling and JSON? | Test with your tools |
| **Data policy** | Retention, region, training on your data? | Terms of service, enterprise agreements |
| **Licence** (open models) | Commercial use allowed? Restrictions? | The model's licence file |

Leaderboards you will hear about: LMArena (human preference voting), MMLU and its harder successors (knowledge), HumanEval / SWE-bench (coding), GPQA (expert questions), MTEB (embeddings). Benchmarks get "saturated" and sometimes leak into training data — trust your own evaluation most.

## Closed vs open: what the words really mean

- **Closed (proprietary) models**: you can use them only through the company's API or apps. You cannot download the weights or see the training data.
- **Open-weight models**: the trained **weights** are published, so you can download, run, fine-tune and inspect them. Training data and code are often **not** fully released.
- **Fully open-source models**: weights, training code **and** training data are released (rarer; examples include research models such as OLMo). The Open Source Initiative publishes a definition of "open source AI" that requires much more than weights.

So most "open-source LLMs" are more precisely **open-weight** models.

### Licences matter

Open weights do not automatically mean "do anything you like":

| Licence type | Examples | Typical terms |
| --- | --- | --- |
| Permissive (Apache-2.0, MIT) | Many Mistral, Qwen and Phi releases | Commercial use allowed; keep notices |
| Custom community licences | Llama community licences, Gemma terms | Commercial use allowed with conditions (acceptable-use policies, attribution, limits for very large companies in some cases) |
| Non-commercial / research | Some research releases | No commercial use |

Before building a product on an open model, **read its licence**, record it, and check the acceptable-use policy.

## Trade-offs side by side

| | Closed API | Open model, self-hosted |
| --- | --- | --- |
| **Capability** | Usually the strongest frontier models | Strong and improving fast; the very best open models trail the frontier by months |
| **Setup** | An API key | GPUs, inference server (vLLM, Ollama, llama.cpp), monitoring |
| **Cost model** | Pay per token; zero when idle | Pay for hardware/GPU hours, busy or idle; cheaper only at high, steady volume |
| **Privacy** | Data sent to the provider (check retention, region, enterprise terms) | Data never leaves your servers |
| **Customisation** | Prompting, provider fine-tuning (where offered) | Full fine-tuning, LoRA, quantisation, any modification |
| **Control** | Provider may change or retire models | You pin the exact version forever |
| **Latency** | Depends on provider load and region | Under your control |
| **Offline / air-gapped** | Not possible | Possible (government, defence, hospitals) |
| **Operations** | Provider handles scaling and uptime | Your team handles everything |

## How to choose: a decision guide

```text
 Must data never leave your servers, or work offline?          ─ yes ─► open-weight, self-hosted
            │ no
 Is the task hard (complex reasoning, code, long documents)?   ─ yes ─► frontier closed model (or best open model, evaluated)
            │ no
 Is volume very high and steady, with an ML/ops team?          ─ yes ─► small open model self-hosted, or a small API model
            │ no
 Start with a small or mid-tier API model; measure; upgrade only where quality demands it.
```

Many production systems use **both**: a cheap small model for routing and simple answers, a frontier model for hard questions, and perhaps a self-hosted open model for sensitive data — behind one interface so models can be swapped (Module 12 covers routing).

## Running an open model locally (try it)

**Ollama** makes running open models on a laptop simple (it downloads quantised models and serves a local API):

```bash
$ ollama pull qwen2.5:1.5b                      # a small open model; larger ones need more RAM or a GPU
$ ollama run qwen2.5:1.5b "Explain overfitting to a beginner in 3 lines."
```

From Python, through Ollama's local REST API:

```python
import requests

response = requests.post(
    "http://localhost:11434/api/chat",
    json={
        "model": "qwen2.5:1.5b",
        "messages": [{"role": "user", "content": "Give me two tips to learn Python faster."}],
        "stream": False,
    },
    timeout=120,
)
print(response.json()["message"]["content"])
```

Hardware rule of thumb: a model needs roughly **(parameters × bytes per parameter)** of memory — a 7-billion-parameter model in 4-bit quantisation needs around 4–5 GB, in 16-bit around 14+ GB, plus room for the context. Module 12 explains quantisation.

## Common mistakes

- **Choosing by hype or a single leaderboard** instead of testing on your own data.
- **Calling every downloadable model "open source"** and ignoring licence terms.
- **Self-hosting to "save money"** at low volume, when GPUs sit idle most of the day.
- **Hard-coding one provider** throughout the codebase, making switching painful.
- **Ignoring data policies** when sending student, patient or customer data to an API.
- **Forgetting model retirement**: closed models are deprecated on schedules — plan upgrades and re-test.

## Interview questions to practise

**1. What is the difference between open-weight and open-source models?**
Open-weight models publish their trained weights, so you can run and fine-tune them, but often not their training data or full training code. Fully open-source models release weights, code and data under an open licence.

**2. When would you self-host an open model instead of using a closed API?**
When data must stay on your infrastructure or work offline, when you need deep customisation or a fixed model version, or when volume is high and steady enough that owning GPUs is cheaper — and you have the team to operate it.

**3. How would you compare two LLMs for a product?**
Build a test set from real user tasks, measure quality (with rubrics or human review), plus latency, cost per completed task, context needs, language support, tool-use reliability and data policy; don't rely only on public leaderboards.

**4. Why do many systems use multiple models?**
Different tasks need different trade-offs: small fast models handle simple, high-volume requests cheaply; frontier models handle hard reasoning; self-hosted models handle sensitive data. Routing between them optimises cost, latency and quality.

**5. What should you check in an open model's licence before using it commercially?**
Whether commercial use is permitted, any user-count or company-size conditions, acceptable-use restrictions, attribution requirements, and rules about redistributing fine-tuned versions.

## Key takeaways

- Major families: GPT, Claude, Gemini (closed APIs) and Llama, Mistral, Qwen, DeepSeek, Phi, Gemma (open weights).
- Compare models on your own tasks: quality, cost, speed, context, languages, tools, data policy and licence.
- "Open" usually means open weights; read the licence.
- Closed APIs give top capability with little effort; self-hosting gives privacy and control at an operations cost.
- Design for multiple models behind one interface — names and leaders will keep changing.

**Next:** where GenAI is used and the careers it creates — [use cases and careers](/notes/generative-ai-masters/genai-use-cases-and-careers/).
