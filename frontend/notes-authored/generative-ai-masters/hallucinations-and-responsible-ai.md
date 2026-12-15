---
title: Hallucinations and Responsible AI
description: Why language models hallucinate and the main types of hallucination, practical mitigation strategies with code, and the foundations of responsible AI — bias and fairness, transparency, accountability, data privacy, intellectual property and model misuse — with a checklist for every GenAI project.
---

## The idea in one sentence

**A hallucination is a fluent, confident answer from an AI model that is false or not supported by any source; responsible AI is the set of habits — grounding, checking, fairness, transparency, privacy and human oversight — that keep such mistakes and other harms from reaching people.**

## A real-life picture: the overconfident student in a viva

In a viva, a student who does not know the answer sometimes **makes one up confidently** — inventing a formula, a date or a book name — because silence feels worse than guessing. Nothing in the exam rewarded saying "I don't know".

Language models behave similarly. They were trained to produce **likely-sounding continuations**, not to check facts. When they do not know, they can still produce something that *sounds* right. A good examiner asks for **sources** and **workings**; a good AI system does the same.

## Why models hallucinate

1. **They predict plausible text, not verified truth.** The training objective rewards the next likely token. A fake citation "looks like" a real one.
2. **Knowledge gaps and cut-offs.** The model may never have seen the fact, or the fact changed after training.
3. **Compressed, imperfect memory.** Billions of facts are squeezed into parameters; rare facts get blurred together (two similar people, two similar laws).
4. **Pressure to answer.** Training and user expectations often reward an answer over "I don't know".
5. **Ambiguous or leading prompts.** "Which award did Dr. X win in 2019?" presumes there was one.
6. **Long or noisy context.** Important details can be missed, or irrelevant retrieved text misleads the model.
7. **Tokenization limits.** Letter-level tasks and exact numbers are hard (see [tokens, context and API pricing](/notes/generative-ai-masters/tokens-context-and-api-pricing/)).

## Types of hallucination

| Type | Example |
| --- | --- |
| **Factual error** | "The Taj Mahal was completed in 1748." |
| **Fabricated reference** | Inventing a research paper, a court judgment, a URL or an API function that does not exist |
| **Unfaithful to the source** | Asked to summarise a contract, the model adds a clause that is not in it |
| **Logical / arithmetic error** | Correct-looking steps that reach a wrong total |
| **Instruction drift** | Ignoring a constraint ("answer only from the document") and using outside knowledge |
| **Confabulated details** | Filling gaps with plausible specifics: names, dates, statistics |

Two useful terms: **intrinsic** hallucinations contradict the provided source; **extrinsic** hallucinations add claims that cannot be verified from the source.

## Mitigation strategies

No single technique removes hallucinations. Combine layers:

| Layer | Technique | Effect |
| --- | --- | --- |
| **Grounding** | Retrieval-augmented generation: give the model the relevant documents and require answers only from them (Module 6) | Biggest single improvement for factual questions |
| **Permission to not know** | "If the documents don't contain the answer, say so." | Reduces invented answers |
| **Citations** | Require source IDs for each claim; verify the IDs exist | Users and code can check claims |
| **Tools** | Calculators, code execution, database lookups, search | Facts and numbers come from systems, not memory |
| **Structured output + validation** | JSON schemas and business-rule checks | Catches impossible values |
| **Self-checking** | Ask the model (or a second model) to verify each claim against the sources; sample several answers and compare (self-consistency) | Flags unsupported content |
| **Prompt design** | Clear, unambiguous questions; avoid leading premises | Fewer forced guesses |
| **Human review** | Experts approve high-stakes outputs | Last line of defence |
| **Evaluation** | Measure hallucination rates on test sets before and after changes | Know if things improve |

### A small grounding check in code

A cheap first-pass check: does each sentence of the answer share enough content words with at least one source passage? It is crude (real systems use an LLM or NLI model as a judge), but it shows the idea of **verifying against sources**:

```python
import re

STOP = {"the", "a", "an", "is", "are", "of", "to", "in", "and", "for", "on", "with", "it", "this", "that"}


def content_words(text: str) -> set[str]:
    return {w for w in re.findall(r"[a-z0-9]+", text.lower()) if w not in STOP and len(w) > 2}


def unsupported_sentences(answer: str, sources: list[str], threshold: float = 0.5) -> list[str]:
    source_words = [content_words(s) for s in sources]
    flagged = []
    for sentence in re.split(r"(?<=[.!?])\s+", answer.strip()):
        words = content_words(sentence)
        if not words:
            continue
        best_overlap = max((len(words & sw) / len(words) for sw in source_words), default=0)
        if best_overlap < threshold:
            flagged.append(sentence)
    return flagged


sources = ["Fees can be paid in three instalments. The last date for the first instalment is 10 January."]
answer = "You can pay fees in three instalments. The first instalment is due on 10 January. Late fees are waived for toppers."
print(unsupported_sentences(answer, sources))   # ['Late fees are waived for toppers.'] — not in the source
```

### Prompt patterns that help

```text
Answer the question using ONLY the policy text inside <policy>.
- Quote or cite the section number for every claim.
- If the policy does not answer the question, reply exactly: "The policy does not cover this."
- Do not guess dates, amounts or names.
```

## Responsible AI: the bigger picture

Hallucinations are one risk. Responsible AI covers the full set of harms an AI system can cause and the practices that prevent them.

### 1. Bias and fairness

Models learn from human-written data, including its stereotypes. Examples:

- Assuming a "doctor" is male and a "nurse" female in generated stories.
- Lower-quality answers for some languages or dialects.
- A screening assistant that ranks CVs differently by name, gender or college.

Practices: test outputs across groups (swap names, genders, languages and compare), avoid using AI for consequential decisions about people without strong evaluation and human review, collect feedback, and document known limitations (Module 14 goes deep).

### 2. Transparency

- Tell users they are interacting with AI, and that answers can be wrong.
- Show **sources** for factual answers.
- Document what the system does, which models it uses, and its known limits (model cards and system documentation).

### 3. Accountability

- A named **owner** for every AI feature.
- **Logs and audit trails** of what the model was asked and answered (with privacy protections).
- A process to report problems and fix them; the ability to switch a feature off quickly.
- Humans remain responsible for decisions — "the AI said so" is not an excuse.

### 4. Data privacy

- Send models **only the data the task needs**; redact personal data where possible.
- Know your provider's **retention, region and training-use** terms; use enterprise agreements or self-hosted models for sensitive data.
- Comply with laws such as India's **Digital Personal Data Protection (DPDP) Act**, the EU's GDPR, and sector rules (health, finance): purpose limitation, consent, user rights to access and erasure.
- Never paste customer data, passwords or confidential documents into public chat tools without permission.

### 5. Intellectual property (IP)

- **Inputs**: do you have the right to use the documents and data you send or train on?
- **Outputs**: generated code or text may resemble licensed material; review and scan code for licence issues; check your provider's terms on output ownership and indemnity.
- **Training data**: copyright questions around training on web data are being decided in courts in several countries — stay updated, and follow your organisation's policy.

### 6. Misuse

The same model that writes a marketing email can write a phishing email. Builders reduce misuse with usage policies, abuse monitoring, rate limits, content moderation and by not exposing dangerous capabilities (such as unrestricted bulk messaging) to anonymous users.

## A responsible-AI checklist for every project

```text
 □ Clear purpose and owner; risks of wrong answers written down
 □ Answers grounded in approved sources where facts matter; citations shown
 □ "I don't know" path and human escalation
 □ Evaluation set (including tricky and adversarial cases) run before every change
 □ Bias checks across user groups and languages
 □ Personal data minimised and redacted; provider terms reviewed; retention limits set
 □ Users told they are using AI; limitations explained
 □ Logs, monitoring and an off-switch
 □ Human review for high-stakes outputs (health, legal, money, grades, hiring)
 □ Licences of models, data and libraries recorded
```

## Common mistakes

- **Trusting fluent answers** without sources or checks.
- **Using AI to make decisions about people** (hiring, grading, loans) without evaluation and human oversight.
- **Sending sensitive data** to tools without checking terms.
- **No way to report or fix errors** once the feature is live.
- **Treating responsible AI as a one-time review** instead of ongoing monitoring.

## Interview questions to practise

**1. What is a hallucination, and why does it happen?**
A confident but false or unsupported output. It happens because models generate plausible text rather than verified facts, have knowledge gaps and cut-offs, compress knowledge imperfectly, and are often pushed to answer rather than say "I don't know".

**2. How would you reduce hallucinations in a customer-support bot?**
Ground answers in retrieved policy documents, require citations and verify them, allow "the policy doesn't cover this" with escalation to a human, use tools for account facts, validate structured outputs, and measure hallucination rates on a test set.

**3. What is the difference between intrinsic and extrinsic hallucinations?**
Intrinsic hallucinations contradict the provided source; extrinsic hallucinations add claims that the source neither supports nor contradicts.

**4. Name four pillars of responsible AI and one practice for each.**
Fairness (test outputs across groups), transparency (disclose AI use and show sources), accountability (owners, logs, an off-switch), privacy (minimise and redact personal data, check provider terms).

**5. What privacy steps would you take before sending student data to an LLM API?**
Send only necessary fields, redact identifiers, review the provider's retention, region and training terms, use enterprise or self-hosted options for sensitive data, document the purpose and consent, and set log retention limits.

## Key takeaways

- Hallucinations come from predicting plausible text; they cannot be fully eliminated, only reduced and caught.
- Grounding with RAG, citations, tools, validation, self-checks and human review work best in combination.
- Responsible AI covers fairness, transparency, accountability, privacy, IP and misuse.
- Keep humans in charge of high-stakes decisions.
- Make responsibility a checklist and an ongoing practice, not a one-time review.

**Next:** set up your GenAI development environment and make your first model calls — [the Module 1 lab](/notes/generative-ai-masters/lab-genai-dev-setup/).
