---
title: "Lab: Mock System Design Interviews"
description: A structured practice lab for system design interviews — how to run mock interviews in pairs or alone, a timed plan, interviewer scripts and follow-up questions for five new problems, a scoring rubric, a worked example for a notification system, self-review templates, and a four-week practice plan.
---

## What this lab is

Reading case studies is not the same as designing under pressure with someone asking "why?" every two minutes. This lab turns the [interview framework](/notes/system-design/interview-framework/) and the Module 9 case studies into **deliberate practice**:

1. Run **timed mock interviews** — in pairs (best), with a mentor, or alone with a recording.
2. Use **interviewer scripts** for five new problems you have not seen worked out.
3. **Score** each attempt with a rubric and write a short self-review.
4. Repeat with a **four-week plan**.

You need: a whiteboard, paper, or a diagram tool (Excalidraw, draw.io), a timer, and ideally a partner. Each mock takes about **60 minutes**: 45 minutes of interview + 15 minutes of feedback.

## How to run a mock interview

### Roles

- **Candidate**: drives the design, thinks aloud, writes requirements and numbers visibly.
- **Interviewer**: reads the prompt, answers clarifying questions from the script (or invents reasonable answers), keeps time, asks the follow-up questions, takes notes against the rubric. Does **not** teach during the interview.
- **Observer** (optional third person): watches communication and time management only.

Swap roles every session — interviewing others teaches you what interviewers notice.

### The 45-minute plan

| Minutes | Phase | Interviewer watches for |
| --- | --- | --- |
| 0–6 | Requirements | Focused questions, explicit scope, non-functional requirements |
| 6–10 | Estimation | Rounded numbers that are then used |
| 10–15 | API and data model | Clear contract, access patterns, justified storage |
| 15–27 | High-level design | Complete end-to-end flows before details |
| 27–40 | Deep dives | Options → trade-offs → choice; depth in 2–3 areas |
| 40–45 | Wrap-up | Failures, bottlenecks, monitoring, next steps |

The interviewer gives **time warnings** at 15, 27 and 40 minutes.

### Practising alone

Set a 45-minute timer, record your screen and voice, and talk aloud as if someone were listening. Afterwards, watch the recording at 1.5× speed and score yourself honestly with the rubric. You can also ask an AI assistant to play the interviewer, using the prompt at the end of this lab — but make it ask questions, not give answers.

## The scoring rubric

Score each dimension from 1 to 4.

| Dimension | 1 — Weak | 2 — Developing | 3 — Solid | 4 — Strong |
| --- | --- | --- | --- | --- |
| **Requirements** | Starts drawing immediately | Some questions, scope unclear | Clear functional and non-functional requirements, scope stated | Prioritises requirements by user impact, spots hidden ones (abuse, privacy) |
| **Estimation** | None, or wildly off | Numbers given but unused | Reasonable numbers that drive 1–2 decisions | Quick, rounded, and shapes the architecture throughout |
| **High-level design** | Incomplete or incoherent | Works for the happy path only | Complete flows for all core features | Clean, minimal, explains why each component exists |
| **Deep dives** | Stays superficial | Goes deep only when pushed | Solid depth in 2 areas with trade-offs | Finds the hardest problems unprompted; compares alternatives precisely |
| **Trade-offs** | Presents choices as obvious | Mentions pros only | Pros and cons for main choices | Quantifies trade-offs, ties them to requirements |
| **Reliability and operations** | Ignored | Mentions "add replicas" | Failure modes, bottlenecks, monitoring | SLOs, degradation strategies, deployments, cost |
| **Communication** | Silent or rambling | Understandable but unstructured | Structured, checks in, uses the board | Leads the conversation, adapts to hints, crisp summaries |

Rough guide: an average of **3** across dimensions is a typical pass for mid-level roles; senior roles expect several **4**s, especially in deep dives, trade-offs and operations.

## Problem 1 — Design a notification system

**Prompt (read aloud):** "Design a service that other teams use to send notifications to users by email, SMS, push and in-app messages."

**Answers to likely clarifying questions:**

- Scale: 50 million users; 200 million notifications/day; peaks of 10× during campaigns.
- Types: transactional (OTP, payment receipts, class starting in 10 minutes) and marketing (offers).
- Users can set preferences per channel and type, and quiet hours.
- Transactional OTPs must arrive within seconds; marketing can be delayed.
- Third-party providers: an email provider, an SMS provider, APNs/FCM for push.

**Follow-up questions to ask during the deep dive:**

1. How do you make sure an OTP is never delayed behind a 10-million-message marketing campaign?
2. The SMS provider allows 100 messages per second. How do you respect that?
3. A provider times out. How do you retry without sending duplicates?
4. How do you avoid sending a student the same "class starting" reminder twice?
5. How do you track delivery and open rates?
6. How do you handle a user who unsubscribed one second before a campaign starts?

### Worked example (what a strong answer covers)

**Requirements**: multi-channel send API; templates; user preferences and quiet hours; priorities; delivery tracking. Non-functional: OTP latency < 5 s p99, at-least-once with deduplication, high availability for transactional sends, provider rate limits.

**Estimation**: 200 M/day ≈ 2,300/s average, ~25,000/s campaign peak. Each record ~1 KB → 200 GB/day of notification logs (keep 30–90 days hot).

**API**:

```text
POST /v1/notifications
{
  "idempotency_key": "class-reminder:session-991:user-5012",
  "user_id": 5012,
  "type": "class_reminder",          ← decides priority and allowed channels
  "template": "class_starting_soon",
  "data": {"course": "System Design with AI", "starts_at": "19:00"},
  "channels": ["push", "in_app"]
}
→ 202 Accepted {"notification_id": "n-81723"}
```

**High-level design**:

```text
 Producers ─► Notification API ─► validate, dedupe (idempotency key), store request
                    │
                    ▼
            Preference & policy check (opt-outs, quiet hours, frequency caps)
                    │
           ┌────────┴──────── priority queues per channel ────────────┐
           ▼                    ▼                  ▼                  ▼
   email-critical/bulk   sms-critical/bulk   push-critical/bulk   in-app (DB + WebSocket)
           │                    │                  │
     email workers         SMS workers         push workers  ── token bucket per provider limit
           │                    │                  │
     email provider        SMS provider       APNs / FCM  ──► delivery webhooks ─► status store ─► analytics
```

**Deep-dive answers**:

- **Priority**: separate queues per channel *and* priority; dedicated workers for critical queues so campaigns cannot starve OTPs ([message queues](/notes/system-design/message-queues/)).
- **Provider limits**: a shared token bucket per provider account in Redis; workers take tokens before sending ([rate limiting](/notes/system-design/rate-limiting/)).
- **Retries without duplicates**: retry transient errors with backoff and jitter; pass the notification ID as the provider's idempotency/reference key when supported; record "sent" before or after the call depending on which failure is worse (a missed reminder vs a duplicate) ([idempotency](/notes/system-design/idempotency/)).
- **Deduplication**: unique constraint on the producer's idempotency key.
- **Unsubscribe race**: re-check preferences at send time in the worker, not only at enqueue time.
- **Failover**: a secondary SMS/email provider behind a circuit breaker for critical messages ([circuit breaker](/notes/system-design/circuit-breaker/)).
- **Tracking**: provider webhooks and open-tracking events flow into an analytics store; per-notification status for support.

Use this as a model for the level of detail expected in the other problems.

## Problem 2 — Design an online judge for coding practice

**Prompt:** "Students submit code for programming problems; the system runs it against hidden test cases and returns a verdict."

**Clarifying answers:** 200,000 submissions/day, spiking 20× during weekly contests; languages: Python, Java, C++, JavaScript; each test run is limited to 2 s CPU and 256 MB; contest leaderboards must update within a few seconds.

**Follow-ups:**

1. How do you run untrusted code safely? (Hint: [VMs and containers](/notes/system-design/vms-and-containers/) — sandboxing, no network, resource limits.)
2. How do you handle a 20× spike at contest start?
3. How do you make verdicts fair when machines differ in speed?
4. How do you design the live leaderboard?
5. What if a worker dies while running a submission?

**What to cover:** submission API → queue → autoscaling sandboxed workers (micro-VMs or gVisor), test data cached on workers, per-language images, CPU-time (not wall-time) limits, idempotent re-runs, results stored and pushed to the client (SSE), leaderboard in a Redis sorted set, plagiarism checks asynchronously.

## Problem 3 — Design a live-class attendance system

**Prompt:** "During live online classes, record which students attended and for how long, for 10,000 concurrent students across 300 classes."

**Clarifying answers:** classes run on a video provider (Zoom-like) that sends join/leave webhooks; students may join from two devices; a student counts as present after 70% of the session; educators can correct attendance; reports feed certificates.

**Follow-ups:**

1. Webhooks arrive late, duplicated and out of order. How do you compute durations correctly?
2. What if the provider's webhooks fail for 20 minutes?
3. How do you handle a student connected on two devices?
4. Where do educator corrections live, and how are they audited?
5. How do you produce the attendance report the moment a class ends?

**What to cover:** idempotent webhook ingestion with signature checks, an event log per (session, student), interval merging to compute presence, reconciliation by polling the provider's participant API, manual overrides stored as separate audited events, final computation as a job at session end + a correction window, SLOs for report freshness.

## Problem 4 — Design a distributed rate limiter service

**Prompt:** "Many internal services need rate limiting. Design a shared rate-limiting service."

**Clarifying answers:** 500,000 checks/s at peak; rules per API key, per user and per route; a check must add under 2 ms; limits must hold across 50 API servers.

**Follow-ups:**

1. Which algorithm, and why?
2. How do you keep counters consistent across servers without adding much latency?
3. What happens when the limiter's datastore is down?
4. How are rules changed without redeploying services?
5. How would you support limits across two regions?

**What to cover:** token bucket or sliding window with atomic Lua scripts in a sharded Redis cluster, a client library with local caching and batching of tokens, fail-open vs fail-closed per rule, rules in a config store pushed to clients, metrics on rejections, and per-region limits with approximate global synchronisation. Compare with your [Module 7 lab](/notes/system-design/lab-rate-limiter-circuit-breaker/).

## Problem 5 — Design a course enrolment and payment flow

**Prompt:** "Design how students pay for and enrol in a course batch that has limited seats (for example, 60 seats in an offline batch)."

**Clarifying answers:** payment through an Indian payment gateway (UPI, cards, net banking); a popular batch can receive 2,000 enrolment attempts in the first minute; a seat must never be sold twice; payments can succeed but notify you late via webhook.

**Follow-ups:**

1. How do you avoid overselling the last seat?
2. A student pays but closes the app before returning. How do they still get enrolled?
3. The payment succeeds after the seat hold expired. What now?
4. How do you reconcile your records with the gateway?
5. What would you show students while the batch is full but holds may expire?

**What to cover:** seat holds with expiry (reservation pattern / TCC — see [distributed transactions](/notes/system-design/distributed-transactions/)), a conditional update or row lock on the seat count, idempotent order creation, webhook-driven confirmation with signature verification and a status-poll fallback, refund or waitlist when a hold expired, daily reconciliation, and a waitlist queue.

## Self-review template

After each mock, write down:

```text
 Problem:                                    Date:            Duration used:
 Rubric scores:  Req _  Est _  HLD _  Deep _  Trade-offs _  Ops _  Comm _   Average: _
 What went well (2 points):
 What I missed (2–3 points, with the correct idea):
 One question I could not answer — and the note I will re-read for it:
 One habit to practise next time:
```

Patterns in your reviews show what to study: if "Deep dives" stays at 2, re-read the module notes for the components you avoided; if "Estimation" is low, drill the numbers table in the framework note.

## Four-week practice plan

| Week | Focus | Sessions |
| --- | --- | --- |
| 1 | Framework and fundamentals | Re-read the framework; do the URL shortener and notification system as mocks; drill estimation (10 quick estimates) |
| 2 | Real-time and data-heavy systems | Chat app and social feed as mocks; one mock as interviewer; review Modules 6 and 4 notes for weak spots |
| 3 | Complex systems | Video streaming, ride-hailing, online judge; focus on deep dives and trade-offs |
| 4 | Polish and new problems | Attendance system, rate limiter, enrolment and payments; two full mocks under strict timing; a final self-review comparing week 1 and week 4 scores |

## Using an AI assistant as an interviewer

If you practise alone, you can use an AI assistant with a prompt like this:

```text
You are a senior engineer conducting a 45-minute system design interview.
The problem is: "<paste the prompt>".
Rules:
- Do not propose solutions. Answer my clarifying questions briefly, inventing realistic numbers if needed.
- Every few minutes, ask one probing "why" or "what if this fails" question about what I just said.
- Warn me at minutes 15, 27 and 40 (I will tell you the time).
- At the end, score me 1–4 on: requirements, estimation, high-level design, deep dives,
  trade-offs, reliability and operations, communication — with one concrete improvement for each.
```

Treat its feedback as a second opinion, not a verdict — compare it with the rubric and the case studies.

## Key takeaways

- Knowledge becomes interview skill only through timed, spoken practice with feedback.
- Use the 45-minute plan, the rubric and the self-review to make each mock count.
- Practise as interviewer too; it shows you what good answers look like.
- New problems reuse the same building blocks: queues, caches, idempotency, rate limits, state machines, partitioning.
- Track scores over weeks and study the weakest dimension deliberately.

**Next module:** Module 10 begins the AI half of the course — [what large language models are](/notes/system-design/what-is-an-llm/), tokens and context windows, embeddings, prompt engineering, model APIs, and the cost and latency of AI features.
