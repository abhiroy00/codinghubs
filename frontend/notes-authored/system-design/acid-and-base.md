---
title: ACID and BASE
description: The two philosophies of data correctness — ACID's atomicity, consistency, isolation and durability explained letter by letter, BASE's basically-available, soft-state, eventually-consistent approach, and how to choose per feature.
---

## The idea in one sentence

**ACID and BASE are two different promises a data system can make: ACID promises that every change is all-or-nothing, valid, isolated from other changes and permanent; BASE promises that the system stays available and that all copies of the data will agree eventually.**

Neither is "better". ACID is what you want when a mistake costs money or trust — payments, bookings, stock. BASE is what you accept when availability and scale matter more than everyone seeing exactly the same thing at the same instant — likes, feeds, view counts, recommendations. Most real systems use both, for different data.

## A real-life picture

- **ACID is a bank transfer at the counter.** The cashier deducts money from your account and credits your friend's account. Either both entries happen or neither does. While the cashier works, nobody else can half-see the transfer. Once the cashier stamps the slip, the transfer is permanent even if the power fails.
- **BASE is a WhatsApp group "seen by" list or a YouTube view counter.** Different people may see slightly different numbers for a moment, but the numbers keep moving and settle on the same value soon. Nobody is harmed by the short delay, and the service never stops working while copies catch up.

---

## Part 1 — ACID

ACID is the guarantee offered by relational databases (PostgreSQL, MySQL, Oracle, SQL Server) and increasingly by others (MongoDB, DynamoDB and distributed SQL systems for transactions within their limits). It applies to **transactions** — groups of operations treated as one unit.

### A — Atomicity: all or nothing

Every operation in the transaction succeeds, or none of them takes effect.

```sql
BEGIN;
UPDATE accounts SET balance = balance - 1000 WHERE id = 'A';   -- debit
UPDATE accounts SET balance = balance + 1000 WHERE id = 'B';   -- credit
COMMIT;
```

If the server crashes after the debit but before the credit, atomicity guarantees the debit is **rolled back** on recovery. Money is never lost in the middle. The database achieves this with its write-ahead log (see [databases and DBMS](/notes/system-design/databases-and-dbms/)): uncommitted changes are undone, committed ones replayed.

Atomicity is about **failures**, not about other users. A good name for it would have been "abortability": any transaction can be safely cancelled as if it never happened.

### C — Consistency: rules are never broken

A transaction moves the database from one **valid** state to another valid state. "Valid" means every rule holds: constraints (`NOT NULL`, `UNIQUE`, `CHECK (balance >= 0)`, foreign keys) and the business invariants your application maintains (the sum of all account balances does not change in a transfer).

If a transaction would break a rule — say the debit would make balance negative and there is a `CHECK (balance >= 0)` — the database rejects the whole transaction.

Important: the "C" in ACID is partly the **application's** responsibility. The database enforces the rules you declare; it cannot know rules you never told it. (This "C" is also a **different idea** from the "consistency" in the CAP theorem, which is about replicas agreeing — a common source of confusion. See the [CAP theorem](/notes/system-design/cap-theorem/).)

### I — Isolation: concurrent transactions do not trip over each other

Many transactions run at the same time. Isolation means each behaves **as if** it ran alone — or at least with clearly defined limits on how much it can see of others' unfinished work.

Without isolation, classic problems appear:

| Problem | What happens | Example |
| --- | --- | --- |
| **Dirty read** | Reading another transaction's uncommitted change, which may be rolled back | You see a balance credited by a transfer that then fails |
| **Non-repeatable read** | Reading the same row twice in one transaction and getting different values | A report reads a price, another transaction changes it, the report reads it again |
| **Phantom read** | Re-running a query returns new or missing rows | "Count bookings for seat 12A" returns 0, then 1 |
| **Lost update** | Two transactions read a value, both modify it, one overwrites the other | Two clerks both set stock from 10 to 9 for two sales — one sale is lost |
| **Write skew** | Two transactions each check a rule, both pass, together they break it | Two doctors both go off-call after each sees "one other doctor is on call" — leaving none |

Databases offer **isolation levels**, trading safety for concurrency:

| Level | Prevents | Allows | Notes |
| --- | --- | --- | --- |
| Read uncommitted | (almost nothing) | Dirty reads | Rarely used; PostgreSQL treats it as read committed |
| **Read committed** | Dirty reads | Non-repeatable reads, phantoms, lost updates | **PostgreSQL's default** |
| **Repeatable read** | Dirty and non-repeatable reads (in PostgreSQL also phantoms, via snapshots) | Write skew | **MySQL InnoDB's default** |
| **Serializable** | All of the above | Nothing — results equal some one-at-a-time order | Safest; may abort transactions that conflict, which you must retry |

Practical techniques you will use:

- **Atomic updates** instead of read-modify-write: `UPDATE products SET stock = stock - 1 WHERE id = 7 AND stock > 0` — one statement, no lost update, and no overselling.
- **Row locks** when you must read then decide: `SELECT … FOR UPDATE` locks the rows until commit.
- **Optimistic concurrency** with a version column: `UPDATE … SET …, version = version + 1 WHERE id = 7 AND version = 12` — if 0 rows changed, someone else won; reload and retry.
- **Serializable isolation** for complex rules (write skew), with automatic retries on serialization failures.

### D — Durability: committed means permanent

Once the database says "committed", the change survives crashes and power loss. The write-ahead log is flushed to stable storage before the commit is acknowledged. In replicated systems, durability is often strengthened by requiring the change to reach a replica in another zone before acknowledging (synchronous replication — see [database replication](/notes/system-design/database-replication/)).

Note the honest limit: durability protects against crashes, not against a disk that is destroyed with no copies, and not against your own `DELETE` statements. That is what replicas and backups are for.

---

## Part 2 — BASE

BASE grew out of large distributed systems where data is replicated across many machines and data centres, and where stopping service to keep every copy perfectly in sync is unacceptable.

### BA — Basically Available

The system keeps responding — reads and writes keep working — even when parts of it fail or are cut off from each other. It may return slightly old data, or accept a write that other replicas learn about later, but it does not refuse service.

### S — Soft state

The state of the system may change over time **even without new input**, because replicas are still exchanging updates in the background. A value you read now might be different a second later, simply because replication caught up.

### E — Eventually consistent

If no new updates are made to an item, **all replicas will eventually return the same value**. "Eventually" usually means milliseconds to seconds, but under failures it can be longer, and the system makes no promise about exactly when.

### What eventual consistency feels like for users

- You like a post; a friend refreshing at the same moment may still see the old like count.
- You change your profile name; for a second, someone sees the old name.
- Two users add items to a shared list at the same time on different replicas; the system must merge both additions (or lose one, if it uses last-write-wins).

Systems built on BASE include Cassandra, DynamoDB (with eventually consistent reads, its default), Riak, DNS, CDNs and many caches. Their designers add tools to tame the "eventually": quorum reads and writes, read-your-writes guarantees, conflict-free data types (CRDTs), and version vectors.

---

## ACID vs BASE side by side

| | ACID | BASE |
| --- | --- | --- |
| Primary goal | Correctness of every transaction | Availability and scale |
| Consistency | Strong — everyone sees committed data immediately | Eventual — copies converge over time |
| Behaviour during failures/partitions | May refuse or delay operations to stay correct | Keeps serving, possibly with stale or conflicting data |
| Typical storage | Single-primary relational databases, distributed SQL | Partitioned, replicated NoSQL stores |
| Developer experience | Simple reasoning: "it either happened or it didn't" | Must handle stale reads, retries and conflicts |
| Good for | Payments, orders, inventory, bookings, ledgers, certificates | Feeds, likes, counters, presence, analytics events, recommendations, caches |

## Choosing per feature, not per system

A single product mixes both:

| Feature in an e-commerce app | Guarantee | Why |
| --- | --- | --- |
| Charging a card and creating the order | ACID | Must never charge without an order, or create an order twice |
| Decrementing stock at checkout | ACID (atomic conditional update) | Overselling the last item causes real cost |
| Product view counter | BASE | Off by a few for a moment — nobody cares |
| "Customers also bought" | BASE | Recomputed periodically anyway |
| Search index | BASE | Updated a few seconds after a product changes |
| Shopping cart | Often BASE with merging | Highly available; conflicts merged (union of items) |

Ask, for each piece of data: **"What is the cost if two users see different values for a few seconds, or if a write is briefly lost?"** If the cost is money, legal risk or broken trust → ACID. If the cost is a slightly old number → BASE is fine and usually cheaper to scale.

## Common mistakes

- **Read-modify-write in application code** (`stock = get(); set(stock - 1)`) without locks or atomic updates — the classic lost update and oversell.
- **Assuming the default isolation level prevents everything.** Read committed does not prevent lost updates or write skew.
- **Confusing ACID consistency with CAP consistency.**
- **Using eventually consistent reads for data that must be exact** (balances, permissions just revoked).
- **Treating "eventually" as "instantly"** — design screens that tolerate delay, and tell users when something is still processing.
- **No retry logic** for serialization failures or optimistic-lock conflicts.

## Interview questions to practise

**1. Explain each letter of ACID with an example.**
Atomicity: a transfer's debit and credit both happen or neither does. Consistency: constraints like non-negative balances and valid foreign keys always hold after a transaction. Isolation: concurrent transactions do not see each other's partial work (to a defined level). Durability: after commit, the transfer survives a crash.

**2. How do you prevent two customers from buying the last item?**
Use an atomic conditional update — `UPDATE products SET stock = stock - 1 WHERE id = ? AND stock > 0` — and check that one row was affected, or lock the row with `SELECT … FOR UPDATE` inside a transaction, or use optimistic versioning with retries.

**3. What is eventual consistency? Give a case where it is acceptable and one where it is not.**
If updates stop, all replicas eventually return the same value, but reads in between may be stale. Acceptable: like counts, feeds, view counters. Not acceptable: bank balances, seat bookings, permission revocations.

**4. What is write skew, and which isolation level prevents it?**
Two transactions each read overlapping data, each makes a decision that is valid on its own, and together they violate a rule (e.g. both doctors leave on-call). Serializable isolation prevents it; alternatives are explicit locks on the rows that represent the rule, or constraints that encode it.

**5. Is the C in ACID the same as the C in CAP?**
No. ACID consistency means transactions preserve the database's rules and invariants. CAP consistency (linearizability) means every read sees the most recent write across all replicas.

## Key takeaways

- ACID: atomic, rule-preserving, isolated, durable transactions — essential for money, stock and bookings.
- Isolation levels trade safety for concurrency; know the anomalies (dirty reads, lost updates, write skew) and the fixes (atomic updates, locks, versions, serializable).
- BASE: basically available, soft state, eventually consistent — chosen for scale and availability where small staleness is harmless.
- Pick per feature by asking what a few seconds of disagreement would cost.

**Next:** why distributed systems are forced to choose between consistency and availability — the [CAP theorem](/notes/system-design/cap-theorem/).
