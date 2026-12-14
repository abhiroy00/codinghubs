---
title: Message Queues
description: Point-to-point message queues in depth — work queues and competing consumers, visibility timeouts and acknowledgements, retries with backoff, dead-letter queues, delayed and priority jobs, FIFO ordering, background job frameworks like Celery, sizing workers with Little's law, and typical use cases.
---

## The idea in one sentence

**A message queue holds tasks in order until a worker is free to take one; each task is delivered to exactly one of the workers, which processes it and confirms it, so slow or heavy work can happen in the background at a steady pace instead of inside the user's request.**

The [message brokers](/notes/system-design/message-brokers/) note introduced the two families of broker. This note focuses on the **point-to-point queue** — the workhorse behind "your video is processing", "we'll email your certificate", and "your report will be ready in a few minutes".

## A real-life picture: the token system at a bank

At a busy bank branch, you take a token and sit down. Several counters call the next token when they are free. Each token is served by **exactly one** counter. If a counter closes for lunch, the others keep serving. If 50 people arrive at once, the queue just gets longer for a while — nobody is turned away, and the counters work at their normal speed.

- The **token machine** is the producer.
- The **list of waiting tokens** is the queue.
- The **counters** are competing consumers (workers).
- Calling the next token when free is **pull-based consumption**.

## The basic pattern: a work queue

```text
                                        ┌──► Worker 1  (busy with job 7)
 Web app ──enqueue job──► [ j12 j11 j10 j9 j8 ] ─┼──► Worker 2  (busy with job 6)
 (responds immediately)                   └──► Worker 3  (takes j8 next)
```

1. The web request **enqueues** a job (`GenerateCertificate{enrolment 88123}`) and immediately responds "We're generating your certificate".
2. Workers **pull** jobs, process them and **acknowledge** them.
3. More workers = more throughput (**competing consumers**). Workers can be added or removed at any time.

### What belongs in a queue

| Good candidates | Why |
| --- | --- |
| Sending emails, SMS, push notifications | Slow, third-party, can retry |
| Video transcoding, image resizing, PDF/certificate generation | CPU-heavy, takes seconds to minutes |
| Report and export generation | Heavy queries; user can wait for a download link |
| Webhooks to partners | Partner may be slow or down; retry later |
| Search indexing, cache warming | Not needed in the request path |
| Payment reconciliation, nightly batch jobs | Scheduled, long-running |
| AI tasks: summarising, embedding documents, grading assignments | Slow and expensive model calls (Module 12) |

What does **not** belong: anything the user must see *right now* to continue ("is my password correct?").

## Acknowledgements and visibility timeouts

What if a worker takes a job and crashes halfway? The queue must give the job to someone else — but not while the first worker is still legitimately working.

**RabbitMQ style:** a delivered message stays "unacked" while the consumer's connection is open. If the connection drops before an ack, the message is requeued.

**SQS style — the visibility timeout:**

```text
 t=0     Worker A receives job 9 → job 9 becomes invisible for 60 s
 t=20    Worker A is still working (it may extend the timeout for long jobs)
 t=45    Worker A deletes job 9 (= ack)              ✔ done
 --- or ---
 t=0     Worker A receives job 9, then crashes
 t=60    Visibility timeout expires → job 9 is visible again → Worker B receives it
```

Set the timeout longer than the normal processing time, and extend it ("heartbeat") for long jobs. Too short: a slow job is given to a second worker while the first is still running — duplicate work. Too long: a crashed worker's job waits a long time before retry.

Either way, **a job can run more than once**, so jobs must be **idempotent**: generating certificate 88123 twice must produce one certificate, not two.

## Retries, backoff and dead letters

Jobs fail: the email provider times out, the database is restarting, the input is bad. A good retry policy:

1. **Classify the error.**
   - *Transient* (timeout, 503, connection reset) → retry.
   - *Permanent* (invalid email address, missing record, validation error) → do not retry; record and alert.
2. **Exponential backoff with jitter**: wait 1 s, 2 s, 4 s, 8 s… plus a random amount, so thousands of failed jobs do not all retry at the same instant and hammer a recovering service.
3. **Maximum attempts**: after N attempts (say 5), move the job to a **dead-letter queue (DLQ)**.
4. **Monitor and replay the DLQ**: alert on new entries, fix the cause, then re-enqueue.

```python
import random


def backoff_delay(attempt: int, base: float = 1.0, cap: float = 300.0) -> float:
    """Exponential backoff with 'full jitter': a random delay between 0 and base * 2^attempt (capped)."""
    return random.uniform(0, min(cap, base * 2 ** attempt))

# attempt 0 → up to 1 s, attempt 3 → up to 8 s, attempt 8 → up to 256 s
```

A **poison message** — one that crashes the worker every time — must reach the DLQ instead of being retried forever and blocking the queue.

## Ordering: standard vs FIFO queues

- **Standard queues** (SQS standard, RabbitMQ with many consumers) give best-effort ordering. With competing consumers, job 2 may finish before job 1. Most background work does not care.
- **FIFO queues** guarantee order — usually **within a group key** (SQS `MessageGroupId`, Kafka partition key). Jobs for the same student are processed one at a time in order; jobs for different students still run in parallel. FIFO queues usually have lower throughput and may offer deduplication within a time window.

If you need ordering, ask: ordering *of what*? Almost always it is "per entity", not global.

## Delayed, scheduled and priority jobs

- **Delayed jobs**: "send a reminder 24 hours before the live class" → enqueue with a delay or an ETA. (SQS delay up to 15 minutes; RabbitMQ via a delayed-message plugin or TTL + dead-letter tricks; Celery `eta`/`countdown`; for long delays, a database table of scheduled jobs polled by a scheduler is often more reliable.)
- **Periodic jobs**: cron-like schedules ("reconcile payments at 2 AM") with Celery beat, Kubernetes CronJobs, or a scheduler service. Make sure only **one** scheduler fires each job (leader election or a lock), or make the jobs idempotent.
- **Priorities**: separate queues per priority (`critical`, `default`, `bulk`) with more workers on `critical` is simpler and more predictable than per-message priority fields. Example: password-reset emails must not wait behind 100,000 marketing emails.

## Background job frameworks

You rarely talk to the broker directly; a framework handles serialisation, retries, scheduling and monitoring:

| Language | Frameworks |
| --- | --- |
| Python | Celery (Redis or RabbitMQ), RQ, Dramatiq, Huey |
| JavaScript/TypeScript | BullMQ (Redis) |
| Ruby | Sidekiq |
| Java | Spring with RabbitMQ/SQS, JobRunr |
| Go | Asynq, River (PostgreSQL) |
| Durable workflows | Temporal, AWS Step Functions |

A Celery task for a Django backend, with safe defaults:

```python
from celery import shared_task
from django.db import transaction


@shared_task(
    bind=True,
    autoretry_for=(ConnectionError, TimeoutError),   # transient errors only
    retry_backoff=True,                               # exponential backoff
    retry_backoff_max=600,
    retry_jitter=True,
    max_retries=5,
    acks_late=True,                                   # ack after the task finishes, not when received
)
def generate_certificate(self, enrolment_id: int) -> None:
    enrolment = Enrolment.objects.select_related("student", "course").get(id=enrolment_id)
    if Certificate.objects.filter(enrolment=enrolment).exists():
        return                                         # idempotent: already generated
    pdf_url = render_and_upload_certificate(enrolment)
    Certificate.objects.create(enrolment=enrolment, pdf_url=pdf_url)


def complete_course(enrolment):
    enrolment.status = "completed"
    enrolment.save()
    # enqueue only after the database commit, so the worker never sees uncommitted data
    transaction.on_commit(lambda: generate_certificate.delay(enrolment.id))
```

Two details worth copying:

- **`transaction.on_commit`** — enqueueing inside a transaction that later rolls back would produce a job for data that does not exist; enqueueing before commit may let the worker run before the data is visible. For guaranteed delivery, use the outbox pattern ([transactions](/notes/system-design/transactions/)).
- **Pass IDs, not objects** — the job loads fresh data when it runs.

## Can I just use my database as a queue?

Yes, at moderate scale. PostgreSQL's `SELECT … FOR UPDATE SKIP LOCKED` lets many workers safely take different rows:

```sql
-- each worker claims one job without blocking the others
UPDATE jobs SET status = 'running', locked_at = now(), attempts = attempts + 1
WHERE id = (
    SELECT id FROM jobs
    WHERE status = 'queued' AND run_at <= now()
    ORDER BY priority DESC, id
    LIMIT 1
    FOR UPDATE SKIP LOCKED
)
RETURNING id, kind, payload;
```

Advantages: one less system to run, and the job is enqueued **in the same transaction** as the business data. Disadvantages: polling load, table bloat from constant updates, and limits at very high throughput. Libraries such as River (Go), Oban (Elixir), Solid Queue (Ruby) and Procrastinate (Python) take this approach.

## Sizing workers: Little's law

How many workers do you need? **Little's law**: the average number of jobs being processed at once = arrival rate × average processing time.

- 50 certificate jobs per second × 0.4 s each = **20 jobs in progress** on average → at least 20 concurrent worker slots, plus headroom (say 30) for spikes and retries.
- If arrivals exceed capacity, the queue grows without limit. **Queue depth and the age of the oldest message** are your key health metrics: "the oldest job has waited 12 minutes" is a clearer alert than "the queue has 3,000 jobs".

Autoscale workers on queue depth or oldest-message age, not on CPU alone.

## Queue vs publish–subscribe

| | Message queue (point-to-point) | Publish–subscribe |
| --- | --- | --- |
| Each message goes to | One consumer | Every subscriber |
| Typical content | A command: "do this job" | An event: "this happened" |
| Adding a consumer | Shares the existing work | Receives its own copy of every message |
| Example | Resize uploaded images | `CoursePublished` → search, notifications, analytics |

They combine naturally: a topic fans an event out to **one queue per subscribing service**, and each service's workers compete on its own queue. See [publish–subscribe](/notes/system-design/publish-subscribe/).

## Common mistakes

- **Non-idempotent jobs**, causing double emails or double charges on redelivery.
- **Retrying permanent errors** forever; no DLQ.
- **Retrying without backoff and jitter**, creating a thundering herd on a recovering service.
- **Visibility timeout shorter than the job time**, so jobs run twice concurrently.
- **Enqueueing before the transaction commits**.
- **Putting large payloads in messages** instead of references to stored data.
- **One queue for everything**, so bulk jobs delay urgent ones.
- **Not monitoring the oldest message age.**

## Interview questions to practise

**1. When would you put work on a queue instead of doing it in the request?**
When it is slow, CPU-heavy, depends on unreliable third parties, or not needed for the immediate response — emails, video processing, reports, webhooks. The request enqueues and returns quickly; workers process at a controlled rate with retries.

**2. What is a visibility timeout and how do you choose it?**
After a consumer receives a message, the queue hides it for a period; if not deleted (acked) in time, it becomes visible again for another consumer. Choose it longer than typical processing time and extend it for long jobs, balancing duplicate processing against slow recovery after crashes.

**3. How do you design retries for a job calling a flaky API?**
Retry only transient errors, with exponential backoff and jitter, up to a maximum number of attempts; then send the job to a dead-letter queue with the error, alert, and replay after fixing. Make the job idempotent, ideally with an idempotency key at the API.

**4. You need jobs for the same user processed in order, but high overall throughput. How?**
Use per-key ordering: a FIFO queue with a message group ID (or a partitioned log keyed by user ID). Jobs for one user are processed sequentially, while different users' jobs run in parallel.

**5. How many workers do you need for 200 jobs per second taking 250 ms each?**
By Little's law, 200 × 0.25 = 50 jobs in progress on average, so at least 50 concurrent slots, plus headroom for spikes and retries — and autoscale on queue depth or oldest-message age.

## Key takeaways

- Queues move slow or unreliable work out of the request path; each job goes to one worker.
- Delivery is at least once: ack after processing and make jobs idempotent.
- Retry transient errors with exponential backoff and jitter; dead-letter the rest.
- Use per-key FIFO when order matters, separate queues for priorities, and on-commit or outbox enqueueing.
- Size workers with Little's law and watch the age of the oldest message.

**Next:** delivering one message to many receivers — [publish–subscribe](/notes/system-design/publish-subscribe/).
