---
title: Database Federation
description: Splitting one big database into several by business function — users, catalogue, orders, payments — why teams do it, what breaks (joins, transactions, reporting), how to migrate step by step, and how it compares with sharding.
---

## The idea in one sentence

**Database federation (functional partitioning) splits one large database into several smaller databases by business function — for example one for users, one for products and one for orders — so that each can be scaled, tuned and owned separately.**

Sharding splits the **same table** across machines by row ([sharding](/notes/system-design/sharding-and-consistent-hashing/)). Federation splits **different tables** into different databases by purpose. It is usually the earlier, gentler step: many systems federate long before (or instead of) sharding.

## A real-life picture: one office becomes departments

A small company keeps every file — HR records, customer contracts, invoices, product designs — in one cabinet in one room. As it grows, the room gets crowded: the accounts team queues behind the design team, a leaking pipe threatens everything at once, and nobody is sure who may change what. So the company gives each department its **own cabinet in its own room**, managed by that department. Each room is calmer and easier to run.

But now, a question like "which customers with unpaid invoices bought the new product?" needs someone to visit three rooms and combine the answers. That is the trade-off of federation.

## What it looks like

Before — one database holds everything:

```text
                    ┌──────────────────────── Main database ────────────────────────┐
 App ─────────────► │ users  sessions  products  categories  orders  payments  reviews │
                    └───────────────────────────────────────────────────────────────────┘
```

After — one database per business area:

```text
 Accounts service ─► [ Users DB: users, sessions, profiles ]
 Catalogue service ─► [ Catalogue DB: products, categories, reviews ]
 Orders service ───► [ Orders DB: orders, order_items ]
 Payments service ─► [ Payments DB: payments, refunds, ledger ]
```

Each database can run on its own server, sized for its own workload. With microservices, this becomes the **database-per-service** pattern: each service owns its data and nobody else reads or writes it directly.

## Why federate?

| Benefit | Explanation |
| --- | --- |
| **Smaller, faster databases** | Each database's working set fits better in memory; indexes and backups are smaller. |
| **Independent scaling** | The catalogue (read-heavy, cache-friendly) and payments (write-critical, strict) can get different hardware, replicas and tuning. |
| **Fault isolation** | A runaway query on the reviews database does not slow down payments. |
| **Different technologies where they fit** | The catalogue might use a document store; payments stay on PostgreSQL. |
| **Team ownership** | Each team changes its own schema without coordinating with every other team. |
| **Security boundaries** | Payment data can live in a tightly restricted database with its own access rules and audits. |
| **Write capacity** | Writes are spread across several primaries instead of one. |

## What breaks — and how to handle it

### 1. Joins across databases

`SELECT … FROM orders JOIN users JOIN products` no longer works when those tables live in different databases.

Options:
- **API composition:** the orders service fetches order rows, then asks the users and catalogue services for names and titles (batching IDs to avoid N+1 calls).
- **Denormalized copies:** store what you need at write time — an order line keeps `product_title` and `price_at_purchase` (which you usually want anyway, because the order must show what was actually bought, even if the product later changes).
- **Read models fed by events:** the orders service subscribes to `ProductUpdated` events and keeps a small local table of product names.

### 2. Transactions across databases

"Create the order **and** charge the payment" can no longer be one local transaction. Use sagas, reservations and the outbox pattern ([distributed transactions](/notes/system-design/distributed-transactions/)) — or redraw the boundary so data that must change atomically stays together.

### 3. Referential integrity

A foreign key cannot point into another database. The orders database cannot enforce that `user_id` exists in the users database. Handle it in the application: validate on write, use events to react when a user is deleted (anonymise or archive their orders), and run periodic consistency checks.

### 4. Reporting and analytics

Business questions often span all areas ("revenue by user city by product category"). Do not query four production databases and join in code. Instead, stream each database's changes (CDC) into a **data warehouse** or lake, where they can be joined freely ([databases and DBMS](/notes/system-design/databases-and-dbms/) on OLTP vs OLAP).

### 5. More moving parts

Four databases mean four sets of backups, upgrades, monitoring dashboards, connection pools and on-call knowledge. Managed databases and automation make this manageable, but the cost is real.

## How to choose the boundaries

Good federation boundaries follow **business capabilities**, not technical layers:

1. **Group tables that change together** in the same transaction — they belong in the same database.
2. **Group tables owned by the same team and the same business concept** (domain-driven design calls these *bounded contexts*: Accounts, Catalogue, Ordering, Payments).
3. **Look at the joins your queries make.** Tables joined in nearly every query probably belong together; tables joined only in reports can live apart.
4. **Separate by very different workloads or security needs** (payments ledger, audit logs, high-volume event data).

A bad split is one where almost every request needs data from several databases, or where most writes need cross-database transactions — that creates a "distributed monolith".

## Migrating step by step (without a big-bang rewrite)

Example: moving `payments` out of the main database.

1. **Draw the boundary in code first.** All payment table access goes through one module/service; nothing else touches those tables directly. Remove joins from other code to payment tables.
2. **Create the new database** and copy the payment tables to it, keeping it in sync with the old one (CDC or logical replication).
3. **Switch reads** in the payment module to the new database; compare results with the old database for a while.
4. **Switch writes** to the new database (often in a short maintenance window, or with careful dual writes).
5. **Remove the old tables** from the main database once nothing uses them.
6. Repeat for the next domain. This incremental approach is often called the **strangler pattern** — the new structure gradually "strangles" the old one.

## Federation vs sharding

| | Federation (functional partitioning) | Sharding (horizontal partitioning) |
| --- | --- | --- |
| Splits by | Business function (different tables) | Rows of the same table (shard key) |
| Example | Users DB, Orders DB, Payments DB | Users 1–10M on shard 1, 10M–20M on shard 2 |
| Number of parts | A handful | Can be hundreds |
| Main gain | Isolation, ownership, independent scaling | Scaling one huge table's writes and storage |
| Main pain | Cross-domain joins and transactions | Cross-shard queries, resharding, shard key choice |
| Usually done | Earlier | Later, per domain that outgrows one primary |

They combine naturally: first federate by domain; later shard only the domain that grows too big (say, orders by `customer_id`), while the rest stay as single databases with replicas.

## A note on the other meaning of "federated"

You may also hear **"federated query"** — querying several databases as if they were one, using tools like PostgreSQL foreign data wrappers, Trino/Presto or cloud federated query features. These are useful for analytics and migrations, but they do not make cross-database joins fast or transactional in production paths. In system design interviews, "database federation" almost always means **functional partitioning**.

## Common mistakes

- **Splitting by technical layer** ("read DB" and "write DB") instead of by business domain.
- **Services reaching into each other's databases**, recreating hidden coupling.
- **Too many tiny databases** for a small team.
- **Cross-database transactions everywhere**, signalling the boundaries are wrong.
- **No plan for reporting**, ending in slow scatter-queries against production.
- **Big-bang migrations** instead of incremental moves with verification.

## Interview questions to practise

**1. What is database federation and how does it differ from sharding?**
Federation splits a database by function — separate databases for users, products, orders — giving smaller, independently scaled and owned databases. Sharding splits one table's rows across machines by a shard key to scale that table's writes and storage.

**2. After federating users and orders, how do you show order history with user names?**
Either compose via APIs (fetch orders, then batch-fetch user names), or keep the needed user fields denormalized in the orders database, updated from user events. For reporting, join in a data warehouse fed by CDC.

**3. How do you keep data consistent across federated databases without cross-database transactions?**
Keep atomic invariants inside one domain's database; coordinate cross-domain workflows with sagas, reservations and the transactional outbox; handle references in the application and with periodic reconciliation.

**4. How would you decide where to draw database boundaries?**
Follow business capabilities and team ownership; keep tables that change together in the same transaction together; look at join patterns; separate very different workloads or security needs.

**5. Describe a safe migration of one domain to its own database.**
Encapsulate access behind one module, replicate the tables to the new database, switch reads and verify, switch writes, then retire the old tables — one domain at a time (strangler pattern).

## Key takeaways

- Federation splits a database by business function so each part is smaller, isolated, independently scaled and owned.
- You lose cross-database joins, transactions and foreign keys — replace them with API composition, denormalized copies, events, sagas and a data warehouse.
- Draw boundaries around business capabilities and data that changes together.
- Migrate incrementally with the strangler pattern.
- Federate first; shard later only the domains that outgrow a single primary.

**Next:** build a sharded key-value store yourself in the [Module 4 lab](/notes/system-design/lab-consistent-hashing/).
