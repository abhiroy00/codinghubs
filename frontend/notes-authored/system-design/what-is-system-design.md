---
title: What Is System Design?
description: What system design means, the requirements and qualities every design balances, how one server grows to millions of users, and how to estimate load.
---

## The idea in one sentence

**System design is the planning of how the parts of a software system — clients, servers, databases, caches, queues and networks — fit together so the system does its job well for the number of people who will use it.**

Writing a function that adds two numbers is programming. Deciding *where* that function runs, how many copies of it run, where its data is stored, what happens when the machine it runs on dies, and how a million people reach it at the same moment — that is system design.

## A real-life picture: from a tea stall to a restaurant chain

Imagine you open a tea stall. You alone take orders, make tea and collect money. With ten customers an hour, this works perfectly. This is a **single server**: one machine does everything.

Now the stall becomes famous and 300 people arrive every hour. You cannot make tea fast enough, so:

- You hire **more tea makers** (more servers) and a person at the counter who **sends each customer to whichever maker is free** (a load balancer).
- You keep **ready-made tea in a flask** for the most common order, so most customers are served instantly (a cache).
- You write every order in a **register** that all makers can read (a shared database).
- When a supplier delivery is late, orders wait in a **queue** on a board instead of being forgotten (a message queue).
- You open **branches in other parts of the city**, so customers do not travel far (data centres and CDNs).
- If one tea maker falls sick, the others carry on — customers barely notice (fault tolerance).

Every one of those decisions has a cost. Extra makers cost salary. A flask of pre-made tea can go cold (stale cache). A shared register can become a crowded bottleneck. System design is the habit of seeing these choices clearly and picking the right ones for the situation you are actually in.

## What a "system" is made of

Almost every web or mobile application is built from the same small set of parts:

| Part | What it does | Everyday example |
| --- | --- | --- |
| Client | The app or browser the user touches | The Swiggy app on your phone |
| DNS | Turns a name into an address | Looking up a number in a phonebook |
| Load balancer | Spreads requests over many servers | The counter person sending you to a free cashier |
| Application server | Runs the business logic | The cook following the recipe |
| Cache | Keeps hot data in fast memory | Tea already in the flask |
| Database | Stores data permanently | The shop's register |
| Message queue | Holds work to be done later | Orders pinned on a board |
| Object storage / CDN | Stores and serves files close to users | A warehouse with local delivery points |
| Monitoring | Tells you when something breaks | A manager watching the floor |

You will meet each of these in detail in this course. For now, notice that a "system" is not one program — it is many programs on many machines, talking over a network.

## Two kinds of requirements

Every design starts with requirements. Interviewers and real projects both split them into two groups.

### Functional requirements — *what* the system does

These are the features a user can see. For a URL shortener:

- A user pastes a long URL and receives a short one.
- Visiting the short URL redirects to the long one.
- A user can see how many times their link was clicked.

### Non-functional requirements — *how well* it does it

These are the qualities that decide the architecture. They are usually more important for system design than the features themselves:

- **Scale:** 100 million new links a month, 10 billion redirects a month.
- **Latency:** a redirect must take under 50 ms for 99% of requests.
- **Availability:** redirects must work 99.99% of the time.
- **Durability:** a short link must never be lost once created.

Two systems with identical features can need completely different designs because of their non-functional requirements. A college project and Instagram both "let users upload photos" — the difference is entirely in the non-functional side.

## The qualities every design balances

| Quality | Plain meaning | Typical question to ask |
| --- | --- | --- |
| Scalability | Can it handle more users by adding resources? | What happens at 10× today's traffic? |
| Availability | Is it up when users need it? | What fraction of time can it be down? |
| Reliability | Does it give correct results, even during failures? | What if a server crashes mid-request? |
| Latency | How long one request takes | How fast must a page load? |
| Throughput | How many requests per second it can handle | What is the peak load? |
| Consistency | Do all users see the same, latest data? | Is it acceptable to show a slightly old like count? |
| Durability | Once saved, is data never lost? | Can we survive a disk or data-centre failure? |
| Maintainability | Can the team change it safely? | How many teams work on it? |
| Security | Is data and access protected? | Who can read or change what? |
| Cost | How much does it cost to run? | Is a 10% faster response worth 3× the bill? |

These qualities pull against each other. Making data strongly consistent across continents adds latency. Making a system extremely available usually means keeping several copies of data, which costs money and makes consistency harder. **There is no perfect design — only designs that fit their requirements.** Saying "it depends" is correct, but only if you then say *on what*, and pick.

## How one server grows to millions of users

The best way to understand system design is to watch a small system grow. Each stage solves the problem the previous stage ran into.

### Stage 1 — One server does everything

```text
  User ──► [ Web app + Database on one machine ]
```

Simple and cheap. Fine for a few hundred users. Problems: if the machine dies, everything is down; the app and the database fight for the same CPU and memory.

### Stage 2 — Separate the database

```text
  User ──► [ App server ] ──► [ Database server ]
```

Now each machine can be sized for its job. The database server gets fast disks and lots of memory; the app server gets CPU. Each can be upgraded independently.

### Stage 3 — Scale up (vertical scaling)

Buy a bigger machine: more CPU cores, more RAM. This is the easiest step and works surprisingly far, but it has a ceiling (the biggest machine you can buy) and the server is still a **single point of failure**.

### Stage 4 — Scale out (horizontal scaling) with a load balancer

```text
                 ┌──► [ App server 1 ]
  User ──► [LB] ─┼──► [ App server 2 ] ──► [ Database ]
                 └──► [ App server 3 ]
```

Many identical app servers sit behind a load balancer. If one dies, the others keep serving. To make this work, app servers must be **stateless**: they must not keep a user's session only in their own memory, because the next request may go to a different server. Sessions move to a shared store such as Redis or the database.

### Stage 5 — Add a cache

Most applications read far more than they write — often 10 to 100 reads for every write. A cache like Redis keeps popular data in memory, so most reads never touch the database.

```text
  App server ──► Cache ──(miss)──► Database
```

### Stage 6 — Replicate the database

One **primary** database takes all writes. Several **replicas** copy its data and serve reads. If the primary fails, a replica can be promoted. Reads scale; the system survives a database machine failure.

### Stage 7 — Static files on a CDN, slow work on a queue

Images, videos, JavaScript and CSS move to object storage served by a **CDN**, close to users. Slow jobs — sending emails, resizing photos, generating reports — go onto a **message queue** and are processed by background workers, so the user does not wait.

### Stage 8 — Shard the data, split the services, go multi-region

When even one primary database cannot take all the writes, the data is split across many databases (**sharding**). Large teams split the app into **services** that deploy independently. To survive the loss of a whole data centre and to be close to users worldwide, the system runs in **multiple regions**.

Notice the pattern: **every stage is a response to a measured problem.** Real teams do not start at stage 8. They start simple and add complexity only when the numbers demand it. Interviewers like to see exactly this reasoning.

## High-level design vs low-level design

| | High-level design (HLD) | Low-level design (LLD) |
| --- | --- | --- |
| Question | Which components exist and how do they talk? | How is each component built inside? |
| Output | Architecture diagram, data flow, choice of databases and queues | Classes, interfaces, database schemas, API contracts, algorithms |
| Example | "Uploads go to object storage; a queue triggers thumbnail workers" | "`ThumbnailJob` has `photo_id`, `sizes[]`; retry 3 times with backoff" |
| Who uses it | Architects, senior engineers, interviews | Every engineer writing the code |

This course covers both: Modules 1–8 build the vocabulary of HLD, Module 9 practises full designs, and labs exercise the LLD details.

## Back-of-the-envelope estimation

Before choosing components, estimate the size of the problem. You do not need exact numbers — you need the right **order of magnitude** (is it 10 requests per second or 100,000?).

### Numbers worth remembering

| Fact | Approximate value |
| --- | --- |
| Seconds in a day | 86,400 (round to 100,000 for quick maths) |
| 1 million requests per day | about 12 requests per second |
| 1 billion requests per day | about 12,000 requests per second |
| Reading from memory | about 100 nanoseconds |
| Reading 1 MB sequentially from memory | about 0.01 ms (10 microseconds) |
| SSD random read | about 0.1 ms (100 microseconds) |
| Round trip inside one data centre | about 0.5 ms |
| HDD disk seek | about 10 ms |
| Round trip India ↔ USA | about 200–250 ms |

The lesson in these numbers: **memory is roughly 1,000 times faster than SSD, and a network trip across the world is thousands of times slower than a trip inside a data centre.** That is why caches and CDNs matter so much.

### A worked example: a photo-sharing app

Assume 10 million daily active users. Each user views 50 photos a day and uploads 1 photo every 10 days. An average photo is 2 MB.

1. **Reads per second:** 10M × 50 = 500M views/day. 500M ÷ 100,000 ≈ **5,000 reads/second** on average. Peak traffic is often 2–3× the average, so plan for about **15,000 reads/second**.
2. **Writes per second:** 10M ÷ 10 = 1M uploads/day ≈ **12 uploads/second**, peak about 40.
3. **Storage per day:** 1M × 2 MB = 2 TB/day. Per year: about **730 TB**, before replicas.
4. **Read-to-write ratio:** roughly 400 : 1.

What the numbers tell us, before drawing anything:

- This is a **read-heavy** system — caching and a CDN for images will do most of the work.
- The write rate is small; a single well-sized primary database can handle the metadata writes.
- Storage grows quickly — photos belong in **object storage** (like Amazon S3), not in the database. The database only stores the photo's metadata and its storage key.

That is the power of estimation: three lines of arithmetic have already shaped the architecture.

## How to approach any design problem

Use the same order every time. It keeps you calm in interviews and organised in real projects.

1. **Clarify requirements.** Functional (features) and non-functional (scale, latency, availability, consistency). Ask; do not assume.
2. **Estimate.** Users, requests per second, read/write ratio, storage, bandwidth.
3. **Define the API.** The few endpoints or calls the system exposes.
4. **Design the data model.** What is stored, how it is accessed, which database fits.
5. **Draw the high-level design.** Clients, load balancer, services, caches, databases, queues.
6. **Deep dive.** Pick the hardest one or two parts — the bottleneck — and design them in detail.
7. **Address failures and scale.** What happens when each component fails? Where would the next bottleneck be?
8. **Summarise trade-offs.** What you chose, what you gave up, and what you would change at 10× scale.

Module 9 turns this into a full interview framework.

## Common beginner mistakes

- **Starting with tools instead of requirements.** "Let's use Kafka and Kubernetes" before knowing the traffic is a red flag.
- **Over-engineering.** Designing sharded multi-region microservices for an app with 1,000 users wastes money and time.
- **Ignoring failure.** Every machine, disk and network link will fail eventually. A design that only works when nothing breaks is not a design.
- **Forgetting the read/write ratio.** It decides whether caching, replicas or write-optimised storage matter most.
- **Treating "scalable" as a feature you add later.** Statelessness and good data models are much cheaper to build in early than to retrofit.
- **No numbers.** "It will be fast" means nothing. "p99 under 200 ms at 5,000 requests per second" means something.

## Interview questions to practise

**1. What is the difference between vertical and horizontal scaling?**
Vertical scaling makes one machine bigger (more CPU, RAM, faster disks). It is simple and needs no code changes, but has a hard upper limit and leaves a single point of failure. Horizontal scaling adds more machines and spreads the work across them. It can grow almost without limit and tolerates machine failures, but needs a load balancer, stateless services and careful data partitioning.

**2. Why must app servers be stateless to scale horizontally?**
Behind a load balancer, consecutive requests from the same user can land on different servers. If a server keeps the user's session only in its memory, the next server will not know the user. Keeping state in a shared store (database, Redis) lets any server handle any request, and lets servers be added or removed freely.

**3. A system serves 50 million requests a day. Roughly how many per second, and what would you plan for?**
50M ÷ ~100,000 seconds ≈ 500 requests per second on average. Peaks are commonly 2–3× the average, so plan capacity for about 1,500 requests per second, with headroom.

**4. What are non-functional requirements, and why do they drive the design?**
They describe how well the system must work: scale, latency, availability, consistency, durability, security and cost. Two systems with the same features can need very different architectures depending on these — a photo app for a college club and one for 500 million users have the same features but almost nothing else in common.

**5. What is a single point of failure? Give two ways to remove one.**
A component whose failure takes the whole system down — for example a single database server. Remove it by adding redundancy (a replica that can take over), and by making failover automatic (health checks plus a load balancer or a database failover manager).

## Key takeaways

- System design decides how components fit together to meet **functional** and, above all, **non-functional** requirements.
- Every design trades qualities against each other: consistency vs latency, availability vs cost, simplicity vs scale.
- Systems grow in stages — separate the database, scale out behind a load balancer, cache, replicate, queue, shard — each step answering a measured problem.
- Estimate first: requests per second, read/write ratio and storage often decide the architecture before you draw a box.
- Use the same steps every time: requirements → estimates → API → data → high-level design → deep dive → failures → trade-offs.

**Next:** every system starts with machines finding each other on a network. Continue with [IP addressing](/notes/system-design/ip-addressing/).
