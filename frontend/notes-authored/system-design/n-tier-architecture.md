---
title: N-Tier Architecture
description: How applications are split into layers and tiers — presentation, application and data — the difference between a logical layer and a physical tier, 1-tier to N-tier designs, layered and hexagonal code structure, and how tiers scale and fail.
---

## The idea in one sentence

**N-tier architecture splits an application into separate tiers — usually a presentation tier (what the user sees), an application tier (the business logic) and a data tier (where data is stored) — so that each tier has one job, can be changed on its own, and can be scaled and secured separately.**

Almost every web system you will design starts as some form of N-tier architecture: a browser or mobile app, a fleet of API servers, and a database. Monoliths, microservices and event-driven systems (the rest of this module) are all ways of organising the **application tier** further.

## A real-life picture: a restaurant

- The **dining room and waiters** are the presentation tier. They talk to customers, take orders and serve food, but they do not cook.
- The **kitchen** is the application tier. Chefs apply the recipes (business rules): how to cook, what can be substituted, what to do when an ingredient runs out.
- The **store room and fridge** are the data tier. They keep the ingredients safely; only the kitchen takes things out.

A customer never walks into the store room. A waiter never changes a recipe. If the restaurant gets busy, it can add waiters without adding chefs, or add chefs without building a bigger store room. That separation of jobs — and the ability to grow each part separately — is what tiers give you.

## Layers vs tiers: an important difference

The two words are often mixed up:

| | Layer | Tier |
| --- | --- | --- |
| What it is | A **logical** grouping of code by responsibility | A **physical** unit that runs separately (its own process, server or container) |
| Example | `views/`, `services/`, `repositories/` folders in one codebase | Browser, API servers, database server |
| Communication | Function calls inside one process | Network calls (HTTP, SQL over TCP) |
| Why | Clean, understandable, testable code | Independent scaling, deployment, security and failure isolation |

You can have **three layers in one tier** (a desktop app with UI, logic and an embedded SQLite file) or **three tiers each containing several layers** (an API server that internally has controller, service and repository layers).

## The classic tiers

### 1. Presentation tier

What the user interacts with: a web page in the browser, a mobile app, a desktop app, or even a command-line tool. It:

- shows data and collects input,
- does light validation for a good experience ("email is required"),
- calls the application tier, usually over HTTP with JSON.

It must **never** be trusted for security or business rules — users can change anything that runs on their own device. A rule like "a student can only see their own marks" must be enforced in the application tier.

### 2. Application (logic / business) tier

The servers that hold the business rules: "a coupon cannot be used twice", "enrolment needs a successful payment", "only educators of this batch can mark attendance". It:

- authenticates users and checks permissions,
- validates input properly,
- runs workflows and transactions,
- talks to the data tier and to other systems (payment gateways, email providers).

This tier is usually **stateless**: any server can handle any request because session data lives in tokens, a cache or the database. That is what lets you put a [load balancer](/notes/system-design/load-balancing/) in front and add servers freely ([availability and scalability](/notes/system-design/availability-and-scalability/)).

### 3. Data tier

Databases, caches, file and object storage. It stores data durably, enforces constraints, and serves queries ([databases and DBMS](/notes/system-design/databases-and-dbms/)). Only the application tier talks to it — never the browser directly.

## 1-tier, 2-tier, 3-tier and N-tier

```text
1-tier:   [ UI + logic + data ]                          (a desktop app with a local file)

2-tier:   [ UI + logic ]  ───────────►  [ Database ]       (client-server: a desktop app talking SQL)

3-tier:   [ UI ]  ──HTTP──►  [ Application ]  ──SQL──►  [ Database ]

N-tier:   [ UI ] ─► [ CDN ] ─► [ Load balancer ] ─► [ API ] ─► [ Cache ] ─► [ Database ]
                                                      │
                                                      └─► [ Search ] [ Queue ─► Workers ] [ Object storage ]
```

| Style | Strengths | Weaknesses | Where you still see it |
| --- | --- | --- | --- |
| **1-tier** | Simple, works offline, no network | One user, no sharing, hard to update everywhere | Mobile apps with local storage, desktop tools |
| **2-tier (client–server)** | Simple; good for small internal tools | Business logic inside every client; each client holds database credentials; hard to scale and secure | Old office applications, some internal admin tools |
| **3-tier** | Logic in one place; database hidden behind the API; each tier scales separately | One more network hop | Most web applications |
| **N-tier** | Specialised tiers (cache, search, queues, CDN) for performance and reliability | More components to run and monitor | Almost every system at scale |

"N-tier" simply means **more than three**: real systems add tiers such as a CDN, a reverse proxy, a cache, background workers, a search engine and an analytics store — each added because a measured need appeared.

## A real example: the Coding Hub learning platform

```text
 Browser / Android / iOS app                          ← presentation tier
          │  HTTPS (JSON)
          ▼
 CDN (static files) ─► Nginx reverse proxy             ← edge tier
          │
          ▼
 Django + DRF API servers (stateless, several copies) ← application tier
          │                  │                 │
          ▼                  ▼                 ▼
     PostgreSQL           Redis cache      Celery workers ◄── Redis queue   ← data and async tiers
          │
          └─► Object storage (videos, PDFs, certificates)
```

Each tier has a different scaling story: the CDN scales automatically, API servers scale horizontally behind the load balancer, PostgreSQL scales vertically and with read replicas, and workers scale by queue length.

## Layers inside the application tier

Inside one API codebase, code is usually organised into layers too:

```text
 Controller / view layer   ── parses HTTP, checks auth, returns JSON
         │
 Service / domain layer    ── business rules and workflows ("enrol a student")
         │
 Repository / data-access  ── SQL or ORM queries
         │
 Database
```

A small example in Python:

```python
# repository layer: only knows how to load and save data
class EnrolmentRepository:
    def __init__(self, db):
        self.db = db

    def exists(self, student_id: int, course_id: int) -> bool:
        row = self.db.execute(
            "SELECT 1 FROM enrolments WHERE student_id = %s AND course_id = %s",
            (student_id, course_id),
        ).fetchone()
        return row is not None

    def add(self, student_id: int, course_id: int) -> None:
        self.db.execute(
            "INSERT INTO enrolments (student_id, course_id) VALUES (%s, %s)",
            (student_id, course_id),
        )


# service layer: business rules, no HTTP and no SQL
class EnrolmentService:
    def __init__(self, enrolments: EnrolmentRepository, payments):
        self.enrolments = enrolments
        self.payments = payments

    def enrol(self, student_id: int, course_id: int) -> str:
        if self.enrolments.exists(student_id, course_id):
            return "already-enrolled"
        if not self.payments.has_paid(student_id, course_id):
            raise PermissionError("payment required")
        self.enrolments.add(student_id, course_id)
        return "enrolled"


# controller layer: HTTP in, HTTP out
def enrol_view(request, course_id, service: EnrolmentService):
    if not request.user.is_authenticated:
        return {"status": 401}
    try:
        result = service.enrol(request.user.id, course_id)
    except PermissionError as error:
        return {"status": 402, "error": str(error)}
    return {"status": 200, "result": result}
```

The benefit: the business rule ("payment required before enrolment") lives in **one** place, can be unit-tested without HTTP or a database, and is reused by the web API, the mobile API and an admin script alike.

### The layering rules

1. **Each layer only calls the layer below it.** A controller must not run SQL directly; the repository must not know about HTTP.
2. **Dependencies point downward (or inward).** Lower layers never import upper ones.
3. **Do not leak details upward.** The service returns domain objects or plain values, not database cursors or HTTP responses.

### Hexagonal (ports and adapters) and clean architecture

A popular refinement puts the **domain logic at the centre** and treats everything else — the web framework, the database, the payment gateway, the email provider — as **adapters** plugged into **ports** (interfaces) the domain defines:

```text
            HTTP adapter      CLI adapter      Test adapter
                   \              |               /
                    ▼             ▼              ▼
                 ┌──────────── Domain core ────────────┐
                 │  business rules, no framework code   │
                 └──────────────────────────────────────┘
                    ▲             ▲              ▲
                   /              |               \
          PostgreSQL adapter   Payment adapter   Email adapter
```

The domain says "I need something that can `charge(amount)`"; a Razorpay adapter, a Stripe adapter or a fake test adapter can fill that port. This makes the core easy to test and lets you change infrastructure without rewriting business rules. Clean architecture and onion architecture are close relatives of the same idea.

## How tiers scale

| Tier | How to scale it |
| --- | --- |
| Presentation | Static files on a CDN; the browser itself does the work |
| Edge / proxy | More proxy instances; managed load balancers |
| Application | Keep it stateless, add more servers behind a load balancer; autoscale on CPU or request rate |
| Cache | Bigger nodes, then a sharded cache cluster |
| Database | Vertical scaling, read replicas, then federation or sharding (Module 4) |
| Workers | Add workers according to queue length |

The usual lesson: the **stateless tiers are easy to scale; the stateful data tier is hard.** Most scaling work in system design is about protecting and spreading the data tier.

## How tiers fail — and what that means for design

Every network hop between tiers is a place where things can go slow or fail:

- **Each hop adds latency.** A request crossing 5 tiers with 2 ms each spends 10 ms just in transit before any work. Avoid chatty designs (an API call that makes 50 database round trips).
- **Each tier needs redundancy.** One database server is a single point of failure even if you have 20 API servers.
- **Failures cascade.** If the database slows down, API servers pile up waiting requests, run out of threads and the whole site appears down. Timeouts, connection pools with limits and circuit breakers (Module 7) stop the spread.
- **Security boundaries follow tiers.** Put the data tier in a private network that only the application tier can reach; expose only the edge tier to the internet.

```text
 Internet ──► [ Public subnet: load balancer ]
                       │
              [ Private subnet: API servers ]
                       │
              [ Private subnet: database ]   ← no public IP, accepts only the API's security group
```

## Common mistakes

- **Business rules in the presentation tier only** (for example price calculation in JavaScript) — easily bypassed.
- **The browser or mobile app talking directly to the database** with embedded credentials.
- **Stateful application servers** (sessions in local memory or files on local disk), which break when the load balancer sends the next request elsewhere.
- **"Layer skipping"** — controllers running raw SQL — so rules end up duplicated and inconsistent.
- **Too many thin tiers** for a small system, adding latency and operations with no benefit.
- **Forgetting that tiers are separate failure domains** — no timeouts between them.

## Interview questions to practise

**1. What is the difference between a layer and a tier?**
A layer is a logical separation of code by responsibility inside one program (controllers, services, repositories). A tier is a physical separation — a separately running process or machine that communicates over the network. Layers help code quality; tiers help scaling, deployment, security and isolation.

**2. Describe 3-tier architecture and why it replaced client–server for web applications.**
Presentation (browser or app), application (API servers with business logic) and data (database). Unlike 2-tier client–server, business logic and database credentials live on servers you control, not in every client, so rules are enforced once, the database is hidden, and each tier can scale independently.

**3. Why should the application tier be stateless?**
So any server can handle any request: the load balancer can spread traffic freely, servers can be added or removed or can crash without losing user sessions, and autoscaling works. State moves to the data tier — a database, a cache or signed tokens.

**4. Where should input validation happen?**
In both places with different goals: in the presentation tier for fast feedback, and always in the application tier for correctness and security, because the client can be modified. The data tier adds a final safety net with constraints (NOT NULL, UNIQUE, foreign keys).

**5. What is hexagonal architecture and what does it buy you?**
The domain logic sits at the centre and defines ports (interfaces) for what it needs; databases, frameworks and external services are adapters plugged into those ports. The core can be tested without infrastructure, and infrastructure can be swapped without changing business rules.

## Key takeaways

- N-tier architecture separates presentation, application and data — each with one job.
- Layers are logical (code organisation); tiers are physical (separate processes and machines).
- Keep business rules and security in the application tier; keep that tier stateless.
- The data tier is the hard part to scale; most system design effort goes into protecting it.
- Every tier boundary adds latency and a failure point — use timeouts, redundancy and private networks.

**Next:** how to organise the application tier itself — [monoliths and microservices](/notes/system-design/monoliths-and-microservices/).
