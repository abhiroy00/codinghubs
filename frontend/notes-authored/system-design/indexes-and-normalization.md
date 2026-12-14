---
title: Indexes and Normalization
description: How indexes make queries fast (B-trees, composite and covering indexes, EXPLAIN, when indexes are ignored) and how normalization removes duplicate data — 1NF to 3NF with examples — plus when and how to denormalize for speed.
---

## The idea in one sentence

**An index is an extra data structure that lets the database find rows without reading the whole table, and normalization is the practice of storing each fact in exactly one place — while denormalization deliberately duplicates facts to make reads faster.**

These are the two everyday tools for a fast, correct relational database. Indexes decide how quickly you can *find* data; normalization decides how safely you can *change* it.

---

## Part 1 — Indexes

### A real-life picture: the index at the back of a book

To find every page that mentions "DNS" in a 900-page book, you could read all 900 pages (a **full table scan**), or turn to the index at the back, find "DNS — pages 112, 340, 341", and go straight there. The index costs a few extra pages and must be updated whenever the book is revised — but it turns a long search into a quick lookup.

### Without an index

```sql
SELECT * FROM orders WHERE customer_id = 4821;
```

If `orders` has 50 million rows and no index on `customer_id`, the database must read **every row** and check each one. On a large table that can take seconds and push useful data out of memory. With an index, it can find the handful of matching rows in a few page reads.

### How a B-tree index works

Most database indexes are **B-trees** (balanced trees). Keys are kept sorted, in a tree that is very wide and very shallow:

```text
                         [  1000  |  2000  ]                     ← root page
                 ┌───────────┼───────────┐
          [ 200 | 600 ]  [ 1300 | 1700 ]  [ 2500 | 3100 ]        ← internal pages
           ┌───┼───┐
   [ 1..199 ] [ 200..599 ] [ 600..999 ] ...                      ← leaf pages: key → row location
```

Each page holds hundreds of keys, so even a table with **hundreds of millions of rows** needs only **3–4 levels**. Finding one key means reading 3–4 pages — often already in memory. Because the leaves are sorted and linked, B-trees are also excellent for **range queries** (`WHERE created_at BETWEEN …`) and **sorting** (`ORDER BY created_at`).

### Index types you should know

| Index | What it is | Example use |
| --- | --- | --- |
| **B-tree** (default) | Sorted tree | Equality, ranges, sorting, prefix `LIKE 'abc%'` |
| **Hash** | Hash table | Equality only (B-tree is usually just as good) |
| **Unique** | Index that also forbids duplicates | Emails, usernames, idempotency keys |
| **Composite (multi-column)** | Index on several columns in order | `(customer_id, created_at)` for "a customer's latest orders" |
| **Covering** | Contains every column a query needs (PostgreSQL `INCLUDE`) | Query answered from the index alone, never touching the table |
| **Partial** | Indexes only rows matching a condition | `WHERE status = 'pending'` — small index for a hot subset |
| **Expression / functional** | Index on a computed value | `lower(email)` for case-insensitive lookups |
| **GIN** (PostgreSQL) | Inverted index | Full-text search, JSONB keys, arrays |
| **GiST / SP-GiST** | Generalised search trees | Geographic data (PostGIS), ranges, nearest-neighbour |
| **BRIN** | Tiny summaries per block range | Huge, naturally ordered tables (time-series logs) |

### Composite indexes and the leftmost-prefix rule

An index on `(customer_id, created_at)` is sorted by `customer_id` first, then by `created_at` within each customer — like a phone book sorted by surname, then first name.

It helps:
- `WHERE customer_id = 42` ✔
- `WHERE customer_id = 42 AND created_at > '2026-12-01'` ✔
- `WHERE customer_id = 42 ORDER BY created_at DESC LIMIT 20` ✔ (already sorted — no extra sort step)

It does **not** help much:
- `WHERE created_at > '2026-12-01'` alone ✘ — like finding everyone named "Riya" in a phone book sorted by surname.

**Column order rule of thumb:** columns used with equality (`=`) first, then the range or sort column.

### Reading a query plan with EXPLAIN

`EXPLAIN ANALYZE` runs the query and shows how the database executed it. An illustrative example on a large `orders` table:

```sql
EXPLAIN ANALYZE
SELECT id, total_inr FROM orders
WHERE customer_id = 4821
ORDER BY created_at DESC LIMIT 20;
```

Before adding an index (simplified output):

```text
Limit  (actual time=2841.3..2841.4 rows=20)
  -> Sort  (Sort Key: created_at DESC)
       -> Seq Scan on orders  (rows=118 ... Rows Removed by Filter: 49999882)
```

After `CREATE INDEX idx_orders_customer_created ON orders (customer_id, created_at DESC);`:

```text
Limit  (actual time=0.05..0.09 rows=20)
  -> Index Scan using idx_orders_customer_created on orders  (rows=20)
```

The **Seq Scan** read and discarded about 50 million rows; the **Index Scan** went straight to 20. What to look for in any plan:

- `Seq Scan` on a big table for a selective filter → probably a missing index.
- A large gap between **estimated** and **actual** rows → outdated statistics (`ANALYZE` the table).
- `Sort` steps on big inputs → an index in the right order could remove them.
- `Rows Removed by Filter` in the millions → the filter is not using an index.

### Why the database might ignore your index

- **A function on the column:** `WHERE lower(email) = 'a@x.com'` cannot use a plain index on `email` → create an expression index on `lower(email)`.
- **A leading wildcard:** `LIKE '%sharma'` cannot use a B-tree → use a trigram (GIN `pg_trgm`) or full-text index.
- **Low selectivity:** if a condition matches a large share of the table (e.g. `status = 'active'` for 90% of rows), scanning is genuinely faster than jumping around through an index.
- **Type mismatches:** comparing a text column to a number may prevent index use.
- **`OR` across different columns** sometimes prevents a single index from being used.
- **Stale statistics** lead the planner to wrong estimates.

### The cost of indexes

Indexes are not free:

- **Slower writes:** every `INSERT`, `UPDATE` (of indexed columns) and `DELETE` must update every affected index. A table with ten indexes does roughly ten extra writes per insert.
- **Storage and memory:** indexes take disk space and compete for the buffer cache.
- **Maintenance:** indexes can bloat and need monitoring.

So index **for your real queries**, not "every column just in case". Find unused indexes (PostgreSQL's `pg_stat_user_indexes` shows how often each index is scanned) and drop them.

### How to choose indexes

1. List the most frequent and most important queries (the access patterns).
2. For each, index the `WHERE` equality columns, then range/sort columns.
3. Consider covering indexes for very hot queries.
4. Add unique indexes wherever the business needs uniqueness (they are both a rule and a speed-up).
5. Verify with `EXPLAIN ANALYZE` and watch write performance.
6. On busy production tables, build indexes without blocking writes — in PostgreSQL, `CREATE INDEX CONCURRENTLY`.

---

## Part 2 — Normalization

### The problem: duplicated facts go out of sync

Imagine storing enrolments in a single wide table:

| enrolment_id | student_name | student_email | course_title | course_price | instructor | instructor_phone |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Aman | aman@x.com | System Design | 45000 | R. Gupta | 98xxxxxx01 |
| 2 | Aman | aman@x.com | Python | 25000 | S. Iyer | 98xxxxxx02 |
| 3 | Riya | riya@x.com | System Design | 45000 | R. Gupta | 98xxxxxx01 |

This causes three classic **anomalies**:

- **Update anomaly:** R. Gupta changes phone number — you must update every row of every student in every course they teach. Miss one, and the data contradicts itself.
- **Insert anomaly:** you cannot record a new course until a student enrols in it.
- **Delete anomaly:** if Riya is the last student and her enrolment is deleted, you lose the fact that the course and its price exist.

**Normalization** fixes this by splitting data so that each fact is stored once.

### The normal forms (the ones that matter in practice)

**First normal form (1NF): one value per cell, no repeating groups.**
A column `courses = "Python, SQL, System Design"` breaks 1NF — you cannot index, join or validate inside it. Store one row per student–course instead.

**Second normal form (2NF): 1NF + every non-key column depends on the whole key.**
In a table keyed by `(student_id, course_id)`, the column `course_title` depends only on `course_id`, not the whole key. Move it to a `courses` table.

**Third normal form (3NF): 2NF + no non-key column depends on another non-key column.**
In `courses(id, title, instructor_id, instructor_phone)`, the phone depends on the instructor, not on the course. Move it to `instructors`.

A memorable summary: *every non-key column must depend on the key, the whole key, and nothing but the key.*

The normalised version:

```text
students(id, name, email)
instructors(id, name, phone)
courses(id, title, price_inr, instructor_id → instructors.id)
enrolments(student_id → students.id, course_id → courses.id, enrolled_at)
```

Now a phone number lives in exactly one row. Courses exist independently of enrolments. Deleting an enrolment deletes nothing else. Joins put the full picture back together whenever you need it. (Stricter forms like BCNF, 4NF and 5NF exist; 3NF is the practical target for most application schemas.)

### Benefits of normalization

- **Correctness** — no contradictory copies.
- **Simpler writes** — update a fact in one place.
- **Less storage**.
- **Flexibility** — new questions can be answered with new joins.

---

## Part 3 — Denormalization: duplicating on purpose

At high read volumes, joins and aggregations computed on every request can become expensive. **Denormalization** stores extra, derived or duplicated data so reads are cheap:

| Technique | Example |
| --- | --- |
| Copy a column | Store `customer_name` on `orders` so order lists need no join |
| Store a counter | `posts.comment_count` instead of `COUNT(*)` on every page view |
| Precompute aggregates | A daily `sales_summary` table for dashboards |
| Materialized view | A saved query result refreshed periodically |
| Read-optimised copies | A search index, a cache, a per-user feed table |
| Embedding (document stores) | A course document containing its module list |

### The price

Every duplicate must be **kept in sync**, and for a while copies can disagree. Ways to keep them consistent:

- **Same transaction:** update the original and the copy together (strongly consistent, but couples the writes).
- **Database triggers:** automatic, but hidden logic that is easy to forget.
- **Application events / CDC:** publish a change and let a consumer update the copies (scalable, eventually consistent).
- **Periodic rebuilds:** refresh materialized views or summary tables on a schedule (simple, stale between refreshes).

### When to denormalize

Normalize first. Denormalize **a specific, measured hot path** when:
- the read happens far more often than the write,
- the join or aggregation is measurably too slow even with good indexes,
- slight staleness is acceptable (or the copy can be updated in the same transaction).

Typical good candidates: counters (likes, views, comments), feed and timeline tables, search documents, dashboard summaries. Poor candidates: money, stock levels, anything where two copies disagreeing causes real harm.

## A worked example: a course platform's slow dashboard

**Problem:** the instructor dashboard shows each course with its student count and average rating. It runs `COUNT(*)` and `AVG(rating)` over millions of enrolment and review rows on every page load — 3 seconds per load.

1. **Index first:** add `CREATE INDEX ON enrolments (course_id)` and `CREATE INDEX ON reviews (course_id)`. Load drops to 400 ms — better, but the dashboard is opened very often.
2. **Denormalize the hot numbers:** add `student_count` and `rating_sum`/`rating_count` columns to `courses`, updated in the same transaction as each enrolment or review. Dashboard reads become a single indexed row read: **5 ms**.
3. **Safety net:** a nightly job recomputes the counters from the source tables and fixes any drift.

Normalized source tables stay the truth; the denormalized counters are a fast, verifiable cache of them.

## Common mistakes

- **No index on foreign-key columns** used in joins and filters.
- **Indexing everything**, slowing writes and wasting memory.
- **Wrong column order** in composite indexes.
- **Wrapping indexed columns in functions** in `WHERE` clauses.
- **Denormalizing everything up front** "for performance", creating sync bugs with no measured benefit.
- **Denormalized copies with no reconciliation**, slowly drifting from the truth.

## Interview questions to practise

**1. How does a B-tree index speed up a query?**
It keeps keys sorted in a shallow, wide tree, so the database finds a key in a few page reads (logarithmic time) instead of scanning every row, and can read ranges in order for range filters and sorting.

**2. Given an index on (a, b), which queries can use it?**
Queries filtering on `a`, or on `a` and `b`, or filtering on `a` and sorting by `b`. A query filtering only on `b` generally cannot use it efficiently (leftmost-prefix rule).

**3. What are the downsides of adding many indexes?**
Slower inserts/updates/deletes (each index must be maintained), more storage and memory use, and more maintenance. Index only for real, important queries and remove unused ones.

**4. Explain 1NF, 2NF and 3NF briefly.**
1NF: atomic values, no repeating groups. 2NF: no column depends on only part of a composite key. 3NF: no column depends on another non-key column. Together: each fact is stored once, depending on the key, the whole key and nothing but the key.

**5. When would you denormalize, and how do you keep the data consistent?**
For a measured, read-heavy hot path where joins or aggregates are too slow and slight staleness is acceptable — e.g. counters or feeds. Keep copies consistent by updating them in the same transaction, via events/CDC, or periodic rebuilds, and reconcile against the source of truth.

## Key takeaways

- Indexes turn full scans into a few page reads; B-trees handle equality, ranges and sorting.
- Composite index order matters (equality columns first, then range/sort); verify with `EXPLAIN ANALYZE`.
- Every index slows writes — index for real queries only.
- Normalize to 3NF so each fact lives in one place and anomalies disappear.
- Denormalize deliberately for measured hot reads, with a plan to keep copies in sync.

**Next:** see all of this in practice in the [Module 3 lab](/notes/system-design/lab-postgresql-vs-mongodb/) — the same app modelled in PostgreSQL and MongoDB.
