---
title: Scalability, Availability and CAP
description: Scalability describes growth under demand while availability describes successful service over time or requests. Two campuses lose connectivity and both attempt to allocate the final seat in a shared batch.
---
## The idea in one sentence

**Scalability describes growth under demand while availability describes successful service over time or requests.**

## A practical example

Two campuses lose connectivity and both attempt to allocate the final seat in a shared batch.

**Study focus** — System design fundamentals: scalability, availability, CAP theorem

Use local services and synthetic records when measuring the example.

```text
Seats before interruption: 1
Campus A requests: 1
Campus B requests: 1
Maximum safe confirmations without extra capacity: 1
```

## How it works

During a network partition a distributed system cannot guarantee both linearizable consistency and a successful response to every request at a nonfailed node. Seat allocation may defer one request. A public catalogue can tolerate a labelled stale copy.

### A closer look

Consider preallocating a quota of seats to each campus before disconnection. This changes which requests can be safely accepted locally and may leave capacity temporarily unused elsewhere. It does not allow both campuses to independently promise the same seat. State the invariant first, then compare reduced availability, delayed confirmation and preallocated capacity against that invariant.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Scalability, Availability and CAP** | Two campuses promise the same seat | Coordinate allocation or partition capacity in advance |
| [Black, isort and flake8](/notes/python-full-stack/black-isort-and-flake8/) | Formatting passes but a rule is wrong | Keep behavioural tests separate from style checks |
| [Test Driven Python with pytest](/notes/python-full-stack/test-driven-python-with-pytest/) | Equality at the threshold goes untested | Include the exact boundary and adjacent cases |

## Interview question

**Will horizontal scaling solve the conflict?**

Extra web replicas increase request capacity but cannot independently guarantee a single shared decision during lost communication.

## Practice exercise

Design a pending state for the disconnected campus. Explain how to reconcile requests after recovery and measure the learner-visible waiting time.

### Check your solution

Only one final confirmation is safe for the shared last seat. A pending response must remain distinct from a confirmed booking until a coordinated decision becomes possible.

## Key takeaways

- Coordinate allocation or partition capacity in advance.
- Scalability describes growth under demand while availability describes successful service over time or requests.

## Module revision

From [FastAPI Request Models](/notes/python-full-stack/fastapi-request-models/)

**Does async accelerate multiplication?**

The calculation is tiny. Async handlers help when awaiting compatible I/O rather than speeding up CPU arithmetic.

Return to the [Python Full Stack module guide](/notes/python-full-stack/).
