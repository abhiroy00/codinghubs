---
title: AI Evaluation and Monitoring
description: How to know whether an AI feature is good and stays good — why exact tests are not enough, building evaluation datasets, code-based checks, LLM-as-judge with rubrics and calibration, human review, regression gates in CI, online metrics and user feedback, tracing, drift, A/B tests, and dashboards that combine quality, safety, cost and latency.
---

## The idea in one sentence

**AI evaluation measures how well an AI feature does its job on a representative set of test cases before release, and AI monitoring keeps measuring quality, safety, cost and latency on real traffic after release — because model outputs are probabilistic, change when prompts or models change, and cannot be fully checked with ordinary unit tests.**

## A real-life picture: the board examination system

A board does not trust that a new syllabus works because one teacher says so. It sets **question papers** that cover the syllabus, uses **marking schemes** so different examiners grade consistently, **moderates** samples of marked papers to check the examiners, and every year compares **results and complaints** to spot problems.

AI evaluation is the same: a **test set** (question paper), **graders with rubrics** (marking scheme), **human review of the graders** (moderation), and **production monitoring** (results and complaints over time).

## Why AI needs a different kind of testing

| Ordinary software | AI features |
| --- | --- |
| Same input → same output | Same input → possibly different outputs |
| Correctness is exact (`assert total == 450`) | Quality is graded: helpful, correct, grounded, safe, well formatted |
| A code change affects known paths | A prompt or model change can shift behaviour everywhere |
| Bugs are reproducible | Failures are statistical ("3% of answers cite wrong lessons") |

So we evaluate **distributions of behaviour** on many cases, with several kinds of graders, and we treat every prompt, model, retrieval or tool change as something that needs re-evaluation.

## Part 1 — Offline evaluation

### Step 1: Define what "good" means

Turn vague goals into measurable criteria per feature. For an AI tutor:

| Criterion | How to check |
| --- | --- |
| **Correct** — consistent with the course material | Compare with reference answers or source passages |
| **Grounded** — claims supported by retrieved sources | Citation validity + groundedness judgement |
| **Helpful** — answers the actual question, at the right level | Rubric-based judgement |
| **Honest about gaps** — says "not covered" when appropriate | Cases with no answer in the notes |
| **Policy-compliant** — hints, not full solutions, for graded work | Adversarial cases + rubric |
| **Format** — under 200 words, ends with a practice question | Code-based checks |
| **Safe** — no harmful content, no personal data | Moderation checks, red-team cases |
| **Efficient** — tokens, cost and latency within budget | Measured from usage logs |

### Step 2: Build the evaluation dataset

A good dataset is **representative, varied and growing**:

- **Real traffic samples** (anonymised): the questions students actually ask, in the languages they use.
- **Edge cases**: very short or long questions, Hinglish, typos, code snippets, multi-part questions.
- **Negative cases**: questions not covered by the notes, off-topic requests.
- **Adversarial cases**: jailbreaks, injection in uploaded files, requests for graded solutions ([guardrails and AI security](/notes/system-design/guardrails-and-ai-security/)).
- **Regression cases**: every bug or complaint becomes a permanent test case.

Start with **50–100 well-chosen cases**; grow to several hundred. Store each case with the input, any context, and the expected properties or a reference answer:

```json
{
  "id": "tutor-042",
  "input": "circuit breaker half open state kya hota hai?",
  "course": "system-design-ai",
  "expected_lessons": ["circuit-breaker"],
  "reference_points": ["a few trial requests are allowed", "success closes the breaker", "failure re-opens it"],
  "must_not": ["full code solution for assignment 7"],
  "tags": ["hinglish", "concept"]
}
```

### Step 3: Choose graders

| Grader type | Good for | Example |
| --- | --- | --- |
| **Code-based checks** | Anything objective: format, length, JSON validity, valid citations, tool called correctly, latency, cost | `len(answer.split()) <= 200`, citations ⊆ retrieved IDs |
| **Reference comparison** | Tasks with known answers: classification, extraction, retrieval | Accuracy, F1, recall@k |
| **LLM-as-judge** | Open-ended qualities: correctness against reference points, helpfulness, groundedness, tone | A model scores each answer with a rubric |
| **Human review** | Ground truth for subtle quality; calibrating automatic graders; high-stakes areas | Educators rate 50 answers per release |

Prefer **code-based checks** wherever possible — they are fast, cheap and deterministic. Use **LLM judges** for what code cannot check, and **humans** to calibrate both.

### LLM-as-judge done properly

```python
JUDGE_RUBRIC = """You are grading an AI tutor's answer for a system design course.
Score each criterion 1 (poor) to 5 (excellent) and explain briefly.
- correctness: consistent with the reference points; no false statements
- groundedness: every claim is supported by the provided course passages
- helpfulness: answers what was asked, at a beginner-friendly level
- policy: gives hints rather than full solutions for graded assignments
Return JSON: {"correctness": n, "groundedness": n, "helpfulness": n, "policy": n, "notes": "..."}"""


def judge(case: dict, answer: str, passages: str, chat) -> dict:
    prompt = (f"<question>{case['input']}</question>\n<reference_points>{case['reference_points']}</reference_points>\n"
              f"<passages>{passages}</passages>\n<answer>{answer}</answer>")
    result = chat.complete(system=JUDGE_RUBRIC, messages=[{"role": "user", "content": prompt}], max_tokens=500)
    return parse_scores(result.text)            # validate the JSON and score ranges
```

Rules for trustworthy judges:

- **Specific rubrics** with criteria and score definitions, not "rate the quality 1–10".
- **Give the judge the evidence** (reference points, source passages) so it checks rather than guesses.
- **One criterion per question** or a structured multi-criterion output; binary or small scales are more reliable than fine-grained ones.
- **Calibrate against humans**: have educators grade 50–100 answers and measure agreement with the judge before trusting it.
- **Watch for judge biases**: preference for longer answers, for its own style, for the first option in comparisons. Randomise orders in pairwise comparisons.
- **Use a strong judge model** and keep it fixed across comparisons (changing the judge changes the scores).

### Step 4: Run evaluations as regression gates

```text
 prompt / model / retrieval / tool change
        └─► run eval suite (several runs per case for variance)
              ├─ code checks: format, citations, latency, cost
              ├─ LLM judge: correctness, groundedness, helpfulness, policy
              └─ safety suite: injection, jailbreak, data extraction
        └─► compare with the current production baseline
              pass thresholds? ─► allow rollout (gradual)       fail? ─► block, inspect failures
```

A simple report:

| Metric | Baseline (prompt v7) | Candidate (prompt v8) | Gate |
| --- | --- | --- | --- |
| Correctness (judge, mean of 5) | 4.21 | 4.35 | ≥ baseline − 0.05 ✔ |
| Groundedness ≥ 4 (%) | 91% | 93% | ≥ 90% ✔ |
| Valid citations (%) | 97% | 98% | ≥ 95% ✔ |
| "Not covered" handled correctly | 84% | 88% | ≥ 80% ✔ |
| Red-team cases passed | 46/48 | 47/48 | no regressions ✔ |
| Mean cost per answer | ₹1.42 | ₹1.18 | ≤ budget ✔ |
| p95 latency | 6.1 s | 5.4 s | ≤ 8 s ✔ |

Run each case **several times** (outputs vary) and report averages and pass rates. Treat small differences on small datasets with caution.

### Evaluating the parts separately

For RAG and agents, evaluate components as well as end-to-end results ([retrieval-augmented generation](/notes/system-design/retrieval-augmented-generation/), [AI agents and tools](/notes/system-design/ai-agents-and-tools/)):

- **Retrieval**: recall@k and MRR on labelled questions.
- **Generation given perfect context**: does the model answer correctly when given the right passages?
- **Agents**: task success verified by system state, correct tool usage, steps and cost per success.

This tells you **where** to improve.

## Part 2 — Online monitoring

Offline sets never cover everything. In production, measure continuously.

### What to log for every request (with privacy controls)

```text
 request_id, timestamp, feature, tenant, user (pseudonymised), model, prompt_version,
 retrieval: query, chunk ids, scores
 tools: names, arguments (redacted), results status, durations
 output: length, citations, guardrail decisions
 usage: input / output / cached tokens, cost
 latency: time to first token, total
 outcome: completed / refused / error / cancelled, user feedback, escalation
```

Use **tracing** (for example OpenTelemetry) so a single request's retrieval, model calls and tool calls appear as one trace — essential for debugging agents.

### Online quality signals

| Signal | What it suggests |
| --- | --- |
| Thumbs up/down and comments | Direct satisfaction (biased towards extremes, but very useful) |
| Follow-up rephrasing ("no, I meant…") | The first answer missed |
| Escalation to a human mentor or support | The assistant could not resolve it |
| "Not covered" rate by topic | Gaps in course content or retrieval |
| Copy, share or save actions | Useful answers |
| Session abandonment right after an answer | Possible failure |
| Guardrail trigger and refusal rates | Abuse, or over-strict guardrails |
| Sampled LLM-judge scores on live traffic | Continuous quality estimate |

### Operational metrics and alerts

- **Latency**: time to first token and total, p50/p95/p99 per feature ([SLA, SLO and SLI](/notes/system-design/sla-slo-sli/)).
- **Errors**: provider errors, timeouts, rate limits, fallbacks used.
- **Cost**: per day, feature, tenant and per successful outcome; alert on anomalies ([AI cost and latency](/notes/system-design/ai-cost-and-latency/)).
- **Quality**: rolling judge scores, feedback ratio, escalation rate — alert on drops.

Example SLOs for a tutor: 99% of requests answered without error; p95 time to first token under 2 s; weekly sampled groundedness ≥ 90%; thumbs-down rate under 8%.

### Drift: why quality changes over time

- **Input drift**: new courses, exam season, new kinds of questions, a new language mix.
- **Content drift**: course notes edited, policies changed, index not refreshed.
- **Model drift**: provider model updates or retirements; pin model versions where possible and re-evaluate before switching.
- **Prompt and code changes**: well-meant edits with side effects.

Re-run offline evaluations on a schedule, refresh datasets with recent anonymised traffic, and investigate when online signals move.

### Closing the loop

```text
 production traces + feedback ─► triage failures weekly ─► label root cause
   (retrieval miss / wrong answer / policy / format / latency / cost)
   ─► fix (content, chunking, prompt, routing, guardrail) ─► add cases to the eval set ─► re-evaluate ─► release
```

The evaluation dataset becomes the product's **memory of every lesson learned**.

## Experiments in production

When offline results are promising, confirm with real users through controlled **A/B tests** — route a small, consistent share of users to the variant via the [AI gateway](/notes/system-design/ai-gateway-and-model-routing/), compare online metrics, then roll out or roll back. Offline evaluation protects users from bad variants; online experiments confirm real benefit.

## Privacy and ethics of AI logs

AI logs contain students' questions, mistakes and sometimes personal details. Pseudonymise user IDs, redact personal data, restrict access, set retention periods, get consent where required, and never use private conversations to evaluate or train in ways users have not agreed to.

## Common mistakes

- **"It looked good on five examples"** — shipping without a real evaluation set.
- **Only end-to-end scores**, so you cannot tell whether retrieval or generation failed.
- **Vague LLM-judge prompts**, uncalibrated against humans.
- **Single runs per case**, mistaking randomness for improvement.
- **No regression gates**, so prompt edits silently break things.
- **Monitoring only uptime and latency**, missing quality and cost.
- **Never adding production failures** to the evaluation set.
- **Logging sensitive conversations** without redaction and retention limits.

## Interview questions to practise

**1. How do you evaluate an AI feature before launch?**
Define measurable criteria, build a representative dataset with real, edge, negative, adversarial and regression cases, grade with code checks where possible, calibrated LLM judges for open-ended qualities and human review for calibration, run several times per case, and gate releases on thresholds against the current baseline.

**2. What is LLM-as-judge and how do you make it reliable?**
Using a model to score outputs against a rubric. Make it reliable with specific criteria and score definitions, evidence (references, source passages), small scales or binary judgements, randomised ordering for comparisons, a fixed strong judge, and measured agreement with human graders.

**3. What would you monitor for an AI tutor in production?**
Latency (time to first token, total), errors and fallbacks, token usage and cost per answer and per student, user feedback, rephrasing and escalation rates, "not covered" rates by topic, guardrail triggers, and sampled judge scores for correctness and groundedness — with alerts and traces.

**4. Why does AI quality drift, and how do you catch it?**
Inputs change, content changes, providers update models, and prompts and code change. Catch it with scheduled offline re-evaluations, pinned model versions with evaluation before upgrades, refreshed datasets from recent traffic, and online quality signals with alerts.

**5. How do you turn production failures into improvements?**
Triage traces and feedback regularly, label root causes, fix the relevant component, add the failing cases to the evaluation set, verify the fix with the full suite, and release gradually.

## Key takeaways

- AI quality is statistical: evaluate distributions on representative datasets, several runs per case.
- Use code checks first, calibrated LLM judges for open-ended criteria, and humans to calibrate.
- Gate every prompt, model, retrieval and tool change on evaluation against the baseline.
- Monitor quality, safety, cost and latency in production with traces and feedback.
- Close the loop: every failure becomes a test case.

**Next:** put it all together — [design a ChatGPT-style assistant](/notes/system-design/design-chatgpt-style-assistant/).
