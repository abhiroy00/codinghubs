---
title: SQL Databases
description: Relational databases explained from scratch — tables, keys and relationships, constraints, SQL queries and joins, transactions, how to scale them, and why PostgreSQL and MySQL are the default choice for most systems.
---

## The idea in one sentence

**A SQL (relational) database stores data in tables of rows and columns, links tables to each other with keys, enforces rules on the data, and lets you ask questions in SQL — all with strong guarantees that the data stays correct.**

Relational databases have run banks, airlines, shops and governments for over forty years. PostgreSQL and MySQL power a huge share of the internet's applications. For most new systems, a relational database is still the right default.

## A real-life picture: a well-kept school register

A school keeps several registers:

- a **student register** — one line per student, each with a unique roll number;
- a **course register** — one line per course;
- an **enrolment register** — one line per "student X took course Y", using the roll number and course code, instead of copying the student's full name and address into every line.

The clerk refuses to write an enrolment for a roll number that does not exist, and refuses two students with the same roll number. Any question — "which students in Class 10 took Chemistry?" — can be answered by looking across the registers. That is a relational database: **tables, keys, rules and questions across tables**.

## Tables, rows and columns

```text
users
┌────┬──────────────┬────────────────────────┬─────────────────────┐
│ id │ name         │ email                  │ created_at          │
├────┼──────────────┼────────────────────────┼─────────────────────┤
│  1 │ Aman Verma   │ aman@example.com       │ 2026-07-01 10:15:00 │
│  2 │ Riya Sharma  │ riya@example.com       │ 2026-07-03 18:40:00 │
└────┴──────────────┴────────────────────────┴─────────────────────┘
```

- A **table** stores one kind of thing (users, courses, orders).
- A **row** is one item (one user).
- A **column** is one attribute with a fixed **type** (integer, text, timestamp, decimal, boolean, JSON…).
- The **schema** defines the tables, columns, types and rules, and the database enforces it on every write.

## Keys and relationships

- **Primary key (PK):** uniquely identifies each row — usually an auto-incrementing integer or a UUID.
- **Foreign key (FK):** a column that refers to another table's primary key, creating a relationship the database enforces.

The three relationship shapes:

| Relationship | Example | How it is modelled |
| --- | --- | --- |
| One-to-one | A user has one profile | `profiles.user_id` is unique and references `users.id` |
| One-to-many | A user places many orders | `orders.user_id` references `users.id` |
| Many-to-many | Students take many courses; courses have many students | A **join table** `enrolments(student_id, course_id)` |

### A small but realistic schema

```sql
CREATE TABLE users (
    id          BIGSERIAL PRIMARY KEY,
    email       TEXT NOT NULL UNIQUE,
    name        TEXT NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE courses (
    id          BIGSERIAL PRIMARY KEY,
    slug        TEXT NOT NULL UNIQUE,
    title       TEXT NOT NULL,
    price_inr   NUMERIC(10, 2) NOT NULL CHECK (price_inr >= 0)
);

CREATE TABLE enrolments (
    user_id     BIGINT NOT NULL REFERENCES users(id),
    course_id   BIGINT NOT NULL REFERENCES courses(id),
    enrolled_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, course_id)        -- a user can enrol in a course only once
);
```

Look at how much correctness the database enforces **for free**:

- `NOT NULL` — no user without an email.
- `UNIQUE` — no two users with the same email, even if two sign-up requests arrive at the same millisecond.
- `CHECK` — no negative prices.
- `REFERENCES` — no enrolment pointing at a user or course that does not exist.
- The composite primary key — no duplicate enrolments.

Rules enforced in the database cannot be bypassed by a bug in one service, a script, or a forgotten code path. **Constraints are one of the strongest reasons to choose a relational database.**

## SQL: asking questions

SQL (Structured Query Language) is declarative: you say **what** you want, and the planner decides **how** to get it.

```sql
-- Who enrolled in the "system-design" course, newest first?
SELECT u.name, u.email, e.enrolled_at
FROM enrolments e
JOIN users   u ON u.id = e.user_id
JOIN courses c ON c.id = e.course_id
WHERE c.slug = 'system-design'
ORDER BY e.enrolled_at DESC
LIMIT 20;

-- How many students does each course have, and what revenue did it bring?
SELECT c.title,
       COUNT(*)            AS students,
       SUM(c.price_inr)    AS revenue_inr
FROM enrolments e
JOIN courses c ON c.id = e.course_id
GROUP BY c.title
ORDER BY students DESC;
```

The operations you will use constantly:

| Operation | What it does |
| --- | --- |
| `SELECT … WHERE` | Filter rows |
| `JOIN` | Combine related rows from several tables |
| `GROUP BY` + `COUNT`/`SUM`/`AVG` | Aggregate |
| `ORDER BY` + `LIMIT` | Sort and paginate |
| `INSERT`, `UPDATE`, `DELETE` | Change data |
| Subqueries, CTEs (`WITH`), window functions | Complex reporting in a single query |

Joins are the superpower of relational databases: data is stored once, in one place, and combined at query time in any way you need — including ways nobody planned when the schema was designed.

## Transactions and ACID

A **transaction** groups several changes so they all succeed or all fail:

```sql
BEGIN;
UPDATE wallets SET balance = balance - 500 WHERE user_id = 1;
UPDATE wallets SET balance = balance + 500 WHERE user_id = 2;
INSERT INTO transfers (from_user, to_user, amount) VALUES (1, 2, 500);
COMMIT;
```

If anything fails before `COMMIT` — a constraint, a crash, a conflict — nothing is applied. Relational databases provide **ACID** guarantees: Atomicity, Consistency, Isolation, Durability. Module 4 covers each letter in detail. For a designer, the key point is: **when your business logic needs several changes to happen together correctly, a relational database makes that easy and safe.**

## PostgreSQL vs MySQL

Both are excellent, free, open source and battle-tested.

| | PostgreSQL | MySQL (InnoDB) |
| --- | --- | --- |
| Strengths | Rich SQL, strict correctness, powerful types (JSONB, arrays, ranges), extensions (PostGIS for geography, pgvector for AI embeddings, TimescaleDB for time series) | Simple to operate, very widely hosted, fast for common web workloads, mature replication |
| Concurrency | MVCC; readers never block writers | MVCC; readers never block writers |
| JSON | JSONB with indexes — a capable document store inside SQL | JSON type with functional indexes |
| Popular with | New projects wanting flexibility and features | Very large classic web stacks; teams already using it |

Either is a safe choice. Many teams default to PostgreSQL today for its features and extensions; the course labs use it.

## Strengths and weaknesses of SQL databases

| Strengths | Weaknesses |
| --- | --- |
| Strong consistency and ACID transactions | Scaling **writes** beyond one primary needs sharding, which SQL databases do not do automatically (with exceptions like distributed SQL) |
| Constraints protect data integrity | Schema changes on very large tables need care (online migrations) |
| Flexible querying with joins and aggregates | Joins across very large tables can become expensive at scale |
| Mature tools, backups, monitoring, skills everywhere | Rigid schemas can slow very early, fast-changing prototypes (less true with JSONB) |
| Excellent for complex relationships | Not ideal for massive simple key-value or append-only workloads |

## How relational databases scale

The usual path, in order of complexity:

1. **Indexes and query tuning.** Most "the database is slow" problems are a missing index or a bad query, not a lack of hardware ([indexes](/notes/system-design/indexes-and-normalization/)).
2. **Connection pooling** (PgBouncer, ProxySQL, or the framework's pool) so thousands of app processes share a few hundred database connections.
3. **Vertical scaling.** Modern servers with 64+ cores and hundreds of GB of RAM handle very large workloads.
4. **Caching** reads in Redis ([caching](/notes/system-design/caching/)).
5. **Read replicas** for read-heavy traffic ([replication](/notes/system-design/database-replication/)).
6. **Partitioning large tables** (for example, by month) inside one database to keep indexes and maintenance manageable.
7. **Splitting by function** — separate databases for separate services (federation, Module 4).
8. **Sharding** — splitting one logical table across many databases by a key like `user_id` (Module 4). Very powerful, but it adds real complexity: cross-shard joins and transactions become hard.
9. **Distributed SQL** systems (CockroachDB, YugabyteDB, Google Spanner, TiDB) shard and replicate automatically while keeping SQL and transactions — at the cost of more latency per write and operational complexity.

Many very large companies run on sharded MySQL or PostgreSQL. You can go a very long way with steps 1–5 alone.

## When a SQL database is the right choice

- The data has **clear structure and relationships** (users, orders, products, payments, enrolments).
- You need **transactions** and **strong consistency** (money, inventory, bookings).
- You need **flexible queries** — filtering, sorting, reporting in ways you cannot fully predict.
- Data integrity rules matter and should be enforced centrally.
- The team knows SQL (almost every team does).

## Common mistakes

- **No foreign keys or constraints** "for speed", then spending months cleaning up orphaned and duplicate data.
- **The N+1 query problem** — loading 100 orders, then running one extra query per order for its user (101 queries). Use a join or a batched `WHERE id IN (...)` query. ORMs make this mistake easy to write.
- **`SELECT *`** in hot paths, fetching far more data than needed.
- **Offset pagination on huge tables** (`OFFSET 500000`) — the database still walks the skipped rows. Use keyset pagination (`WHERE id < last_seen_id ORDER BY id DESC LIMIT 20`).
- **Storing money as floating point.** Use `NUMERIC`/`DECIMAL` or integer paise.
- **Long-running transactions** holding locks and blocking others.
- **Schema changes that lock big tables in production** — plan online migrations (add nullable column, backfill in batches, then add constraints).

## Interview questions to practise

**1. What is a foreign key and why use one?**
A column that references another table's primary key. The database then refuses rows that point to non-existent records, and can block or cascade deletes, keeping relationships consistent no matter which code path writes the data.

**2. How do you model a many-to-many relationship?**
With a join table holding both foreign keys — for example `enrolments(user_id, course_id)` with a composite primary key or unique constraint — plus any attributes of the relationship itself, such as `enrolled_at`.

**3. What is the N+1 query problem and how do you fix it?**
Fetching a list with one query and then issuing one more query per item for related data, causing N+1 round trips. Fix it with joins, `IN (...)` batch loading, or the ORM's eager-loading features.

**4. How would you scale a PostgreSQL database for a read-heavy application?**
Fix queries and indexes, add connection pooling, scale the server vertically, cache hot reads in Redis, and add read replicas for read traffic (being aware of replication lag). Consider partitioning large tables, and only later shard or move to distributed SQL if writes outgrow one primary.

**5. Why prefer keyset pagination over OFFSET for large tables?**
OFFSET makes the database read and discard all skipped rows, so deep pages get slower and slower. Keyset pagination uses an indexed condition (`WHERE id < :last_id`) so each page costs the same regardless of depth.

## Key takeaways

- Relational databases store data in tables linked by primary and foreign keys, with a schema the database enforces.
- Constraints (`NOT NULL`, `UNIQUE`, `CHECK`, foreign keys) and ACID transactions keep data correct centrally.
- SQL with joins answers questions nobody planned for.
- Scale in steps: tune queries and indexes, pool connections, scale up, cache, add replicas, then partition and shard.
- For most systems, PostgreSQL or MySQL is the right default — reach for something else when a specific need demands it.

**Next:** the other big family — [NoSQL databases](/notes/system-design/nosql-databases/), and the problems they were built to solve.
