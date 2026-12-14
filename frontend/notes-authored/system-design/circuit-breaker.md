---
title: Circuit Breaker
description: How the circuit breaker pattern stops cascading failures — the closed, open and half-open states, failure thresholds and windows, timeouts, retries with backoff, fallbacks, bulkheads and load shedding, a working Python implementation, and how to tune and monitor breakers in production.
---

## The idea in one sentence

**A circuit breaker wraps calls to another service and, when that service keeps failing or timing out, "trips" and stops sending calls to it for a while — returning an error or a fallback immediately — so that one sick dependency cannot drag the whole system down with it.**

## A real-life picture: the electrical circuit breaker at home

When a faulty heater draws too much current, the circuit breaker in your house **trips** and cuts power to that circuit. Without it, the wires would overheat and start a fire that destroys the whole house. Once the fault is fixed, you **reset** the breaker and power flows again.

A software circuit breaker does the same: it detects a dangerous pattern (repeated failures), cuts off calls to protect the rest of the system, and later tries again carefully.

## The problem: cascading failure

Imagine the course page calls a **recommendations service** to show "students also took…". One day the recommendations database becomes slow, and each call now takes 30 seconds instead of 50 ms.

```text
 Users ──► Course API (200 worker threads) ──► Recommendations service (now takes 30 s)

 t = 0 s    requests arrive at 100/s; each waits 30 s on recommendations
 t = 2 s    all 200 threads are stuck waiting
 t = 3 s    new requests queue up, then time out — including login, enrolment, payments
            → the whole site is "down" because of a non-essential feature
```

Nothing was wrong with the course API itself. It ran out of threads (or connections, or memory) **waiting** for a slow dependency. Slow is often worse than dead: a dead service fails fast, a slow one ties up resources. And the callers' retries make the sick service even busier, so it cannot recover. This chain reaction is a **cascading failure**.

Three defences work together:

1. **Timeouts** — never wait forever.
2. **Circuit breakers** — stop calling something that is clearly failing.
3. **Bulkheads** — limit how much of your capacity any one dependency can consume.

## The three states

```text
               failures exceed threshold
   ┌──────────┐ ─────────────────────────► ┌──────────┐
   │  CLOSED  │                            │   OPEN   │  calls fail immediately
   │ (normal) │ ◄───────┐                  │          │  (or return a fallback)
   └──────────┘         │                  └──────────┘
                trial   │                        │ cool-down time passes
                calls   │                        ▼
                succeed │                  ┌───────────┐
                        └──────────────────│ HALF-OPEN │  let a few trial calls through
                                           └───────────┘
                         trial call fails ───► back to OPEN
```

| State | Behaviour | Moves on when |
| --- | --- | --- |
| **Closed** | Calls pass through normally; results are recorded | Failure rate (or count) in the recent window crosses the threshold → **Open** |
| **Open** | Calls are rejected **instantly** without touching the dependency | The cool-down period (e.g. 30 s) passes → **Half-open** |
| **Half-open** | A limited number of trial calls go through | Trials succeed → **Closed**; any trial fails → **Open** again |

The "open" state gives the sick service breathing room to recover and frees the caller's threads immediately. "Half-open" checks for recovery without flooding the dependency.

## What counts as a failure?

- **Timeouts** — the most important signal.
- **Connection errors** — refused, reset, DNS failure.
- **Server errors** — HTTP 5xx, gRPC `UNAVAILABLE`, `DEADLINE_EXCEEDED`.
- **Slow calls** — some libraries (Resilience4j) also trip when too many calls are *slower* than a threshold, even if they succeed.

What should **not** count: client errors such as 400, 404 or 409. "Course not found" is a correct answer, not a sign that the service is sick. Counting them would let bad user input trip the breaker for everyone.

## Tuning parameters

| Parameter | Meaning | Typical starting value |
| --- | --- | --- |
| Window | Which recent calls are considered: last N calls (count-based) or last N seconds (time-based) | Last 20–100 calls or 10–60 s |
| Minimum calls | Do not judge on too few calls (2 failures of 2 calls is not a trend) | 10–20 |
| Failure-rate threshold | Trip when this share of calls in the window failed | 50% |
| Slow-call threshold | Treat calls slower than this as failures | Somewhat above the dependency's normal p99 |
| Open duration (cool-down) | How long to reject calls before trying again | 10–60 s, sometimes growing with each re-trip |
| Half-open trial calls | How many calls to let through to test recovery | 1–10 |

There is no universal setting. Tune per dependency, using real latency and error data, and test it with fault injection.

## A working implementation in Python

```python
import threading
import time
from collections import deque


class CircuitOpenError(Exception):
    """Raised instead of calling the dependency while the breaker is open."""


class CircuitBreaker:
    def __init__(self, name, failure_threshold=0.5, window=20, minimum_calls=10,
                 open_seconds=30.0, half_open_trials=3):
        self.name = name
        self.failure_threshold = failure_threshold
        self.minimum_calls = minimum_calls
        self.open_seconds = open_seconds
        self.half_open_trials = half_open_trials
        self.results = deque(maxlen=window)        # True = success, False = failure
        self.state = "closed"
        self.opened_at = 0.0
        self.trials_in_flight = 0
        self.lock = threading.Lock()

    def _trip(self) -> None:
        self.state = "open"
        self.opened_at = time.monotonic()
        self.results.clear()
        print(f"[{self.name}] breaker OPEN")

    def _before_call(self) -> None:
        with self.lock:
            if self.state == "open":
                if time.monotonic() - self.opened_at < self.open_seconds:
                    raise CircuitOpenError(self.name)
                self.state = "half-open"
                self.trials_in_flight = 0
            if self.state == "half-open":
                if self.trials_in_flight >= self.half_open_trials:
                    raise CircuitOpenError(self.name)
                self.trials_in_flight += 1

    def _after_call(self, success: bool) -> None:
        with self.lock:
            if self.state == "half-open":
                if not success:
                    self._trip()
                    return
                self.trials_in_flight -= 1
                self.results.append(True)
                if len(self.results) >= self.half_open_trials:
                    self.state = "closed"
                    self.results.clear()
                    print(f"[{self.name}] breaker CLOSED")
                return
            self.results.append(success)
            if len(self.results) >= self.minimum_calls:
                failure_rate = self.results.count(False) / len(self.results)
                if failure_rate >= self.failure_threshold:
                    self._trip()

    def call(self, function, *args, **kwargs):
        self._before_call()
        try:
            result = function(*args, **kwargs)
        except Exception as error:
            self._after_call(success=not is_failure(error))
            raise
        self._after_call(success=True)
        return result


def is_failure(error: Exception) -> bool:
    """Only infrastructure problems count; a 404 is a valid answer, not a sick service."""
    status = getattr(getattr(error, "response", None), "status_code", None)
    return status is None or status >= 500
```

Using it with a timeout and a fallback:

```python
import requests

recommendations_breaker = CircuitBreaker("recommendations")


def fetch_recommendations(course_id: int) -> list:
    response = requests.get(
        f"http://recommendations:8000/courses/{course_id}/similar",
        timeout=(0.2, 0.5),                       # 200 ms to connect, 500 ms to read
    )
    response.raise_for_status()
    return response.json()


def similar_courses(course_id: int) -> list:
    try:
        return recommendations_breaker.call(fetch_recommendations, course_id)
    except (CircuitOpenError, requests.RequestException):
        return popular_courses_from_cache()      # fallback: the page still renders
```

In production, use a maintained library rather than your own: **Resilience4j** (Java), **Polly** (.NET), **pybreaker** or **aiobreaker** (Python), **opossum** (Node.js), **gobreaker** (Go). Service meshes such as **Istio/Envoy** provide outlier detection and connection limits — a breaker at the infrastructure level — without code changes.

## Fallbacks: what to do when the breaker is open

| Fallback | Example |
| --- | --- |
| **Cached or stale data** | Last known course catalogue from Redis |
| **Default value** | Show "popular courses" instead of personalised ones |
| **Degraded feature** | Hide the recommendations section |
| **Queue for later** | Accept the analytics event into a queue and process it when the service recovers |
| **Fail fast with a clear error** | Payment service down: "Payments are temporarily unavailable, please try again in a few minutes" |

Choose per feature. Non-essential features degrade quietly. For essential ones (payments), it is better to fail fast and honestly than to fake success.

## Timeouts: the first line of defence

A breaker can only react to failures it sees, and a call with no timeout may never fail. Rules:

- **Every network call gets a timeout**: HTTP clients, database drivers, Redis, gRPC deadlines.
- Set timeouts from the dependency's **real latency** (a bit above its p99), not a round "30 seconds".
- **Budget across hops**: if the user-facing request has 2 s in total, internal calls cannot each take 2 s. gRPC deadline propagation does this automatically.
- Separate **connect** timeouts (short) from **read** timeouts.

## Retries: helpful, but dangerous

Retrying a transient failure often succeeds. But retries multiply load exactly when a service is struggling:

```text
 3 layers of services, each retrying 3 times → up to 3 × 3 × 3 = 27 calls to the bottom service for 1 user request
```

Safe retry rules:

1. Retry only **transient** errors (timeouts, 503, connection reset) and only **idempotent** operations, or those protected by an idempotency key ([idempotency](/notes/system-design/idempotency/)).
2. Use **exponential backoff with jitter** ([message queues](/notes/system-design/message-queues/)).
3. **Limit attempts** (2–3) and retry at **one layer only**, usually the one closest to the user.
4. Use a **retry budget**: retries may add at most, say, 10% extra traffic.
5. **Never retry while the breaker is open.** Breaker and retries work together: retries cover brief blips, and the breaker stops retry storms during real outages.

## Bulkheads: isolate the damage

A ship's hull is divided into watertight compartments (bulkheads), so one leak floods one compartment, not the whole ship. In software:

- give each dependency its **own limited pool** of threads, connections or concurrent calls (for example at most 20 concurrent calls to recommendations),
- so that when recommendations is slow, it can use up only its own 20 slots while logins and payments keep theirs.

```python
import threading

recommendation_slots = threading.BoundedSemaphore(20)


def with_bulkhead(semaphore, function, *args):
    if not semaphore.acquire(timeout=0.05):        # do not queue: reject quickly if full
        raise CircuitOpenError("bulkhead full")
    try:
        return function(*args)
    finally:
        semaphore.release()
```

## Load shedding and back-pressure

When a service itself is overloaded, accepting every request makes all of them slow. It is better to **reject some quickly** (HTTP 503 or 429) and serve the rest well:

- cap concurrent requests or queue length, and reject beyond it,
- shed low-priority traffic first (analytics, prefetching) before critical traffic (checkout, login),
- drop requests that have already waited longer than the client will wait (the client has timed out, so the work is wasted).

## Where the breaker lives

- **In the client library** of each calling service (per dependency, per instance): simple, but every instance learns about failures separately.
- **In a sidecar or service mesh** (Envoy outlier detection ejects failing hosts from the load-balancing pool): consistent and language-independent.
- **In the API gateway** for calls from the edge to services ([API gateway](/notes/system-design/api-gateway/)).

Breakers can be **per dependency** or **per host**. If one of five replicas is broken, a per-host breaker (outlier ejection) removes just that replica instead of cutting off the whole service.

## Monitoring breakers

- Export the **state** of each breaker as a metric, and **alert when a breaker opens**. An open breaker means a dependency is failing, even if users see only a degraded page.
- Track rejected calls, fallback usage, and success and failure rates per dependency.
- Log every state change with the reason.
- **Test it**: inject latency and errors (chaos testing with Toxiproxy, a mesh's fault injection, or a feature flag) and check that breakers trip, fallbacks work and the system recovers.

## Common mistakes

- **No timeouts**, so the breaker never sees a failure.
- **Counting 4xx client errors as failures.**
- **Retry storms**: retrying at every layer, without backoff, and even while a breaker is open.
- **One shared breaker for unrelated operations**, so a broken endpoint blocks healthy ones.
- **Fallbacks that call another fragile service**, or fake success for operations that really failed (e.g. pretending a payment worked).
- **Thresholds copied from a blog post** instead of tuned to real latency and traffic.
- **No alerting on open breakers**, so degraded features go unnoticed for days.

## Interview questions to practise

**1. What is a circuit breaker and why is it needed?**
A wrapper around remote calls that tracks failures and, past a threshold, stops calling the dependency for a cool-down period, failing fast or returning a fallback. It prevents cascading failures, where callers exhaust threads and connections waiting for a sick service, and it gives that service room to recover.

**2. Explain the three states.**
Closed: calls pass and results are recorded. Open: calls are rejected immediately until a cool-down passes. Half-open: a few trial calls are allowed; success closes the breaker and failure reopens it.

**3. How do retries and circuit breakers interact?**
Retries handle short, transient blips; the breaker handles sustained failure. Retries should use backoff with jitter, be limited, apply only to idempotent operations and at one layer, and stop entirely while the breaker is open, to avoid retry storms.

**4. What is the bulkhead pattern?**
Isolating resources per dependency — separate thread pools, connection pools or concurrency limits — so one slow dependency can exhaust only its own share and not the capacity needed for other features.

**5. The recommendations service is down. What should the course page do?**
The breaker opens after repeated timeouts, so calls fail immediately; the page uses a fallback such as cached popular courses, or hides the section, and the rest of the page renders normally. Monitoring alerts on the open breaker so the team can fix the dependency.

## Key takeaways

- Slow dependencies cause cascading failures by tying up callers' resources.
- Circuit breakers fail fast when a dependency is sick and probe carefully for recovery.
- Timeouts come first; retries must be limited, jittered and idempotent; bulkheads isolate damage.
- Design a fallback for every dependency: degrade non-essential features, fail clearly on essential ones.
- Alert on open breakers and test failures on purpose.

**Next:** protecting services from too much traffic in the first place — [rate limiting](/notes/system-design/rate-limiting/).
