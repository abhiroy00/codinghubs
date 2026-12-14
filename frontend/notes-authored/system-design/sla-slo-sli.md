---
title: SLA, SLO and SLI
description: How to define, measure and manage reliability — service level indicators, objectives and agreements, choosing good SLIs, the nines and downtime budgets, error budgets and policies, burn-rate alerting, latency percentiles, composite availability, and a worked SLO set for a learning platform.
---

## The idea in one sentence

**An SLI (service level indicator) is a measurement of how well a service is working, such as the percentage of successful requests; an SLO (service level objective) is the target you set for that measurement, such as "99.9% of requests succeed each month"; and an SLA (service level agreement) is a contract with customers that promises a level of service and states the penalty if you miss it.**

They turn the vague question "is the system reliable?" into numbers that engineers, product managers and the business can agree on.

## A real-life picture: the pizza delivery promise

A pizza shop promises "delivery in 30 minutes, or the pizza is free".

- **SLI** — what they measure: the time from order to delivery, for every order.
- **SLO** — their internal target: "95% of orders delivered in 25 minutes". They aim *stricter* than the promise, so they have a safety margin.
- **SLA** — the customer promise with a penalty: "30 minutes or it's free".

If deliveries start creeping towards 25 minutes, the manager acts — adds a rider, pauses a new menu launch — **before** pizzas start going out free.

## The three terms in detail

| | SLI | SLO | SLA |
| --- | --- | --- | --- |
| What it is | A measured ratio or value | A target for an SLI over a time window | A contract containing SLOs and consequences |
| Example | Successful requests ÷ valid requests | 99.9% over 30 days | 99.5% monthly, or a 10% service credit |
| Audience | Engineers | Engineering and product | Customers, legal, sales |
| Missing it means | — | Act: slow down releases, fix reliability | Pay penalties, lose trust |
| Should be | Close to what users experience | Achievable and meaningful | Looser than the SLO |

Not every service needs an SLA (internal services and free products often have none), but every important service should have SLOs.

## Choosing good SLIs

A good SLI reflects **what users actually experience**. CPU usage at 90% is not an SLI — users do not feel CPU. Users feel failed requests, slow pages, missing data.

The standard form is a ratio of **good events to valid events**:

```text
 SLI = good events / valid events × 100%

 availability:  requests answered without a server error / all valid requests
 latency:       requests answered in under 300 ms / all valid requests
```

Common SLI types by kind of system:

| System type | SLIs |
| --- | --- |
| **Request-driven** (APIs, websites) | Availability (non-5xx share), latency (share under a threshold), quality (share served without degradation) |
| **Data pipelines and queues** | Freshness (share of data processed within N minutes), correctness, coverage |
| **Storage** | Durability (data not lost), read and write availability, latency |
| **Real-time** (WebSockets, live classes) | Connection success rate, message delivery latency |

Decisions to make for each SLI:

- **Where to measure**: at the load balancer (close to users, covers more failures) or in the application (more detail). Real-user monitoring or synthetic probes catch problems like DNS and CDN failures that servers never see.
- **What counts as valid**: exclude client errors (4xx caused by bad input) and health checks; decide about requests from bots.
- **What counts as good**: a 200 that took 9 seconds is not "good" for users — combine latency and errors, or use separate SLIs.

## Latency: use percentiles, not averages

Averages hide pain. If 95 requests take 100 ms and 5 take 5 seconds, the average is 345 ms, which looks fine, but 1 in 20 users waits 5 seconds.

| Percentile | Meaning |
| --- | --- |
| p50 (median) | Half of requests are faster than this |
| p95 | 95% are faster; 1 in 20 is slower |
| p99 | 1 in 100 is slower — often your most active users, who make many requests |
| p99.9 | The extreme tail |

A latency SLO is best written as a **share of requests under a threshold**: "99% of course-page requests are served in under 500 ms". This form is easy to compute from histograms and to combine with error budgets.

Also: **tail latency amplifies**. A page that makes 20 backend calls in parallel waits for the slowest one, so a backend p99 of 1 second becomes the *typical* page experience.

## The nines

| Availability | Downtime per year | Per 30-day month | Per week |
| --- | --- | --- | --- |
| 99% ("two nines") | 3.65 days | 7.2 hours | 1.7 hours |
| 99.9% ("three nines") | 8.76 hours | 43.2 minutes | 10.1 minutes |
| 99.95% | 4.38 hours | 21.6 minutes | 5 minutes |
| 99.99% ("four nines") | 52.6 minutes | 4.3 minutes | 1 minute |
| 99.999% ("five nines") | 5.26 minutes | 26 seconds | 6 seconds |

Each extra nine costs roughly **10× more** effort and money: redundancy across zones or regions, automated failover, careful deployments, round-the-clock on-call. Users also have limits — if their own mobile network works 99% of the time, they cannot tell 99.99% from 99.999%.

**100% is the wrong target.** It is impossible, and chasing it freezes all change. The right SLO is the **lowest level at which users are still happy**.

## Composite availability

A request that depends on several components in series can only be as available as the product of their availabilities ([availability and scalability](/notes/system-design/availability-and-scalability/)):

```text
 Load balancer 99.99% × API 99.9% × Database 99.95% × Payment provider 99.9%
 = 0.9999 × 0.999 × 0.9995 × 0.999 ≈ 99.74%
```

So you cannot promise 99.9% for checkout if it depends on a provider that only offers 99.9%, unless you add redundancy, fallbacks or asynchronous processing. Your SLOs must be consistent with your dependencies' SLOs.

## Error budgets: turning SLOs into decisions

If the SLO is 99.9% successful requests over 30 days, then **0.1% of requests are allowed to fail**. That allowance is the **error budget**.

```text
 30-day traffic: 50,000,000 requests
 SLO 99.9% → error budget = 0.1% × 50,000,000 = 50,000 failed requests this month

 Day 12: a bad deployment caused 30,000 errors → 60% of the budget used, 20,000 left
```

The error budget gives product and engineering **one shared rule** instead of endless arguments:

- **Budget left** → ship features, run experiments, deploy often. Some risk is acceptable — that is what the budget is for.
- **Budget running out or exhausted** → slow down: freeze risky releases, focus on reliability work, improve tests and rollbacks, until the service is back within its SLO.

An **error budget policy** writes this down in advance: "If more than 50% of the monthly budget is used in a week, the team pauses feature launches and holds a review; if the budget is exhausted, only bug fixes and reliability work ship until the 30-day window recovers."

Error budgets also reveal **over-reliability**: if a team never uses any of its budget, it may be moving too slowly or spending too much.

## Alerting on SLOs: burn rate

Alerting on every error spike wakes people up for nothing; alerting only when the monthly SLO is broken is too late. **Burn-rate alerts** look at how fast the error budget is being consumed:

```text
 burn rate = observed error rate / error rate allowed by the SLO

 SLO 99.9% → allowed error rate 0.1%
 current error rate 1.44% over the last hour → burn rate 14.4
 at burn rate 14.4, a 30-day budget lasts about 2 days
```

A common approach (from Google's SRE workbook) uses **multiple windows**:

| Severity | Condition | Meaning |
| --- | --- | --- |
| Page (urgent) | Burn rate > 14.4 over 1 hour **and** over 5 minutes | 2% of the monthly budget gone in an hour — act now |
| Page | Burn rate > 6 over 6 hours (and 30 minutes) | 5% of the budget gone in 6 hours |
| Ticket (next working day) | Burn rate > 1 over 3 days (and 6 hours) | Slowly using up the budget |

The short window makes the alert stop quickly once the problem is fixed; the long window prevents alerts on brief blips.

A Prometheus-style expression for the 1-hour error ratio:

```text
sum(rate(http_requests_total{service="courses", code=~"5.."}[1h]))
  /
sum(rate(http_requests_total{service="courses"}[1h]))
  > (14.4 * 0.001)
```

## A worked example: SLOs for a learning platform

| User journey | SLI | SLO (30-day rolling) |
| --- | --- | --- |
| Log in | Share of login requests that succeed (non-5xx) | 99.9% |
| Browse the course catalogue | Share of catalogue page requests served under 800 ms | 99% |
| Watch a recorded lesson | Share of video starts that begin playing within 3 seconds | 99% |
| Join a live class | Share of join attempts that connect successfully | 99.5% during scheduled class hours |
| Pay for a course | Share of checkout attempts that end in a definite outcome (success or clear failure), not an error or hang | 99.9% |
| Certificates | Share of certificates generated within 10 minutes of course completion | 99% |
| AI mentor | Share of answers whose first token arrives within 5 seconds | 95% |

Notes on this design:

- SLOs follow **user journeys**, not individual microservices — users do not care which service failed.
- Different journeys get **different targets**: payments matter more than recommendations.
- The certificate SLI is a **freshness** SLI for an asynchronous pipeline.
- The live-class SLO applies only **during class hours**, when it matters.
- A public SLA for institutional customers might promise 99.5% monthly availability of the learning portal, with service credits — deliberately looser than the internal SLOs.

## SLAs in practice

A real SLA defines:

- **Scope**: which services and features are covered.
- **Measurement**: how and where availability is measured, the time window, and what counts as downtime.
- **Exclusions**: scheduled maintenance (with notice), customer-caused issues, force majeure.
- **Remedies**: usually **service credits** (for example 10% of the monthly fee below 99.5%, 25% below 99%), rarely cash.
- **Claims process**: customers must usually request credits within a set period.

Read your **providers'** SLAs too (cloud, payment gateway, SMS, AI model APIs): their promises limit yours, and their remedies rarely cover your losses.

## Making SLOs work in a team

1. **Start small**: two or three SLOs for the most important user journeys.
2. **Base targets on history**: measure the current level first, then set a target users would be happy with.
3. **Publish dashboards**: SLI, SLO, remaining error budget and burn rate for each journey.
4. **Agree the error budget policy** with product leadership before you need it.
5. **Review regularly** (monthly or quarterly): are the SLOs still the right ones? Are users complaining even when SLOs are met? Then the SLIs are measuring the wrong thing.
6. **Use them in post-incident reviews**: how much budget did the incident burn?

## Common mistakes

- **Measuring what is easy (CPU, memory) instead of what users feel.**
- **Averages instead of percentiles** for latency.
- **Aiming for 100%**, or copying "five nines" without the budget to achieve it.
- **SLA as strict as (or stricter than) the SLO**, leaving no safety margin.
- **Too many SLOs** that nobody looks at.
- **SLOs per microservice only**, missing whether whole user journeys work.
- **No error budget policy**, so missed SLOs change nothing.
- **Alerting on individual errors** instead of on SLO burn rate.

## Interview questions to practise

**1. Explain SLI, SLO and SLA with an example.**
SLI: the measured share of checkout requests completing without a server error. SLO: a target of 99.9% over 30 days. SLA: a contract promising customers 99.5% monthly availability, with service credits if missed. The SLO is stricter than the SLA to give a safety margin.

**2. What is an error budget and how is it used?**
It is the amount of unreliability the SLO allows — for 99.9%, 0.1% of requests in the window. While budget remains, teams can ship and take risks; when it is being used up quickly or is exhausted, the agreed policy shifts effort to reliability and freezes risky changes.

**3. Why should latency SLOs use percentiles?**
Averages hide the slow tail that many users actually experience. Percentiles (or "share of requests under X ms") show how many users get a slow experience, and tail latency compounds when pages call many services.

**4. How much downtime does 99.95% allow per month?**
About 21.6 minutes in a 30-day month (0.05% of 43,200 minutes).

**5. How would you alert on an SLO without paging people for every blip?**
Use multi-window burn-rate alerts: page when the error budget is burning fast over both a long and a short window (e.g. 14.4× over 1 hour and 5 minutes), and open tickets for slow, sustained burns over days.

## Key takeaways

- SLIs measure user experience as good events ÷ valid events; SLOs set targets; SLAs are contracts with penalties.
- Choose SLIs per user journey, measure latency with percentiles, and set SLOs below 100% on purpose.
- Each nine costs about ten times more; dependencies cap what you can promise.
- Error budgets turn reliability into a shared decision rule between product and engineering.
- Alert on burn rate, review SLOs regularly, and keep SLAs looser than SLOs.

**Next:** preparing for the worst day — [disaster recovery](/notes/system-design/disaster-recovery/).
