---
title: Disaster Recovery
description: Planning for the day things go badly wrong — RPO and RTO, the kinds of disaster (including human error and ransomware), backup strategies and the 3-2-1 rule, point-in-time recovery, the four DR strategies from backup-and-restore to multi-site active-active, failover and failback, runbooks, DR drills and chaos engineering.
---

## The idea in one sentence

**Disaster recovery (DR) is the set of plans, copies and practised procedures that let you bring a system and its data back after a major failure — a lost data centre, a deleted database, a ransomware attack — within a time and with a data loss the business has agreed to accept.**

High availability ([availability and scalability](/notes/system-design/availability-and-scalability/)) keeps a system running through **small, common** failures, such as a server dying. Disaster recovery handles **large, rare** ones that high availability cannot absorb.

## A real-life picture: the fire in the records office

A college keeps every student's marks and certificates in one office. One night, a fire destroys it.

- If the only copy was in that office, the records are gone.
- If photocopies were made every Friday and stored in the same building, they burned too.
- If copies were made **every evening** and kept at **another campus**, the college loses at most one day of updates — and needs a few days to set up a temporary office and re-enter that day's changes.
- If a **second office in another city** was kept fully up to date and staffed, work continues the next morning.

Each option costs more than the one before. Disaster recovery is about choosing deliberately how much loss and downtime is acceptable, and paying for exactly that.

## The two numbers that drive every DR decision

```text
       last good copy                       disaster                          service restored
  ────────────●────────────────────────────────✖────────────────────────────────────●──────────► time
              │◄──────── RPO: data lost ──────►│◄─────────── RTO: downtime ────────►│
```

- **RPO — Recovery Point Objective**: the maximum **data loss**, measured in time, that is acceptable. "RPO 5 minutes" means after a disaster you may lose at most the last 5 minutes of changes. It is decided by **how often and how quickly you copy data**.
- **RTO — Recovery Time Objective**: the maximum **downtime** acceptable before service is restored. "RTO 1 hour" means the system must be running again within an hour. It is decided by **how much is prepared in advance** and how automated recovery is.

Different data and systems deserve different targets:

| System | Example RPO | Example RTO | Why |
| --- | --- | --- | --- |
| Payments and the enrolment ledger | ~0 (seconds) | 15–60 minutes | Losing payments is unacceptable |
| Student progress and submissions | 5–15 minutes | 1–4 hours | Losing a few minutes of progress is annoying but recoverable |
| Course videos and materials | 24 hours | 4–24 hours | Can be re-uploaded from source; served by a CDN meanwhile |
| Analytics warehouse | 24 hours | Days | Can be rebuilt from source data |
| Logs | Hours | Days | Useful, not critical |

Smaller RPO and RTO cost more. The business decides how much each hour of downtime and each minute of lost data costs, and engineering designs to match.

## What counts as a disaster?

| Type | Examples | Does replication alone help? |
| --- | --- | --- |
| **Infrastructure** | Data centre fire, power or cooling failure, flood | Yes, if copies are in another location |
| **Regional / provider** | A whole cloud region or provider service down for hours | Only if copies are in another region or provider |
| **Human error** | `DELETE FROM enrolments;` without `WHERE`, a dropped table, a bad migration, deleting the wrong bucket | **No** — replication copies the mistake instantly to every replica |
| **Software bugs** | A release that corrupts data for hours before anyone notices | **No** — corruption is replicated too |
| **Security** | Ransomware encrypting servers and backups, a compromised admin account deleting resources | **No** — unless backups are isolated and immutable |
| **Third-party** | A SaaS provider loses your data or shuts down | Only with your own exports |

The most important lesson in this table: **replicas are not backups.** A replica protects against hardware failure; only **point-in-time backups that are kept separate** protect against deletion, corruption and attack. Human error and bad deployments cause far more data loss than fires do.

## Backups done properly

### What to back up

Databases, object storage (uploads, certificates), configuration and secrets (in a secure vault), infrastructure definitions (Terraform, Kubernetes manifests in Git), message broker data that is the source of truth, and SaaS data you depend on.

### Types of backup

| Type | What | Trade-off |
| --- | --- | --- |
| **Full** | A complete copy | Simple to restore; slow and large |
| **Incremental** | Changes since the last backup of any kind | Small and fast; restore needs the whole chain |
| **Differential** | Changes since the last full backup | Middle ground |
| **Snapshot** | Point-in-time copy of a disk or volume | Fast; must be application-consistent (flush or freeze writes, or use the database's own backup tools) |
| **Logical** (`pg_dump`, `mysqldump`) | SQL or data export | Portable across versions; slow for large databases |
| **Physical + log archiving** | Copy of data files + continuous write-ahead log (WAL) archiving | Enables point-in-time recovery |

### Point-in-time recovery (PITR)

The write-ahead log records every change ([databases and DBMS](/notes/system-design/databases-and-dbms/)). If you keep a base backup **plus** every WAL file since, you can restore the database to **any moment** — for example to 14:31:59, one second before someone ran the bad `DELETE` at 14:32:00.

```text
 base backup (Sunday 02:00) ──► WAL WAL WAL WAL WAL … WAL (Wednesday 14:31:59) ✔ stop here
                                                         └─ 14:32:00 bad DELETE ✖ not replayed
```

Tools: pgBackRest, Barman or WAL-G for PostgreSQL; managed databases (RDS, Cloud SQL) provide PITR as a setting. PITR gives an RPO of seconds to minutes for human errors and corruption — something replication can never provide.

### The 3-2-1 rule (and its modern extension)

- **3** copies of your data,
- on **2** different types of storage,
- with **1** copy off-site (another region or provider).

Modern versions add **1 immutable or air-gapped copy** and **0 errors in restore tests** (3-2-1-1-0). **Immutable** backups — object storage with object lock (WORM: write once, read many) — cannot be deleted or encrypted even by an attacker with admin credentials, for the retention period. Keep backup credentials separate from production credentials.

### Backups you have not restored are hopes, not backups

The classic DR failure: backups ran every night for two years, and on the day they were needed, they turned out to be empty, corrupted, missing a table, or impossible to restore in under three days. Therefore:

- **Automate restore tests**: regularly restore the latest backup into a fresh environment and run checks (row counts, recent records, application smoke tests).
- **Measure restore time.** A 2 TB database that takes 9 hours to restore cannot meet a 1-hour RTO, whatever the backup frequency.
- **Monitor backups**: alert when a backup fails, is unusually small, or WAL archiving falls behind.
- **Encrypt backups** and manage the keys carefully — a backup you cannot decrypt is lost.

## The four DR strategies

Ordered from cheapest and slowest to most expensive and fastest (the names are widely used by cloud providers):

```text
 Cost ▲
      │                                          ┌─────────────────────────┐
      │                                          │ 4. Multi-site           │ RTO ~0, RPO ~0
      │                               ┌──────────┤    active-active        │
      │                               │ 3. Warm  └─────────────────────────┘
      │                    ┌──────────┤ standby  │ RTO minutes, RPO seconds
      │                    │ 2. Pilot └──────────┘
      │         ┌──────────┤ light    │ RTO tens of minutes to hours, RPO minutes
      │         │ 1. Backup└──────────┘
      │         │ & restore│ RTO hours to a day+, RPO hours
      └─────────┴──────────┴───────────────────────────────────────────────────────► Speed of recovery
```

### 1. Backup and restore

Backups are copied to another region. After a disaster, you **build the infrastructure from code** and restore data.

- RPO: hours (backup frequency) — or minutes with continuous log shipping. RTO: hours to a day or more.
- Cheapest: you pay only for backup storage.
- Requires infrastructure as code; restoring large databases is slow.

### 2. Pilot light

The **core data** is continuously replicated to the DR region (a database replica runs there), but application servers are **switched off** or scaled to zero. In a disaster, you start the application tier, scale it up and switch traffic.

- RPO: seconds to minutes (replication lag). RTO: tens of minutes to a few hours.
- Low cost: one small replica plus storage.

### 3. Warm standby

A **scaled-down but fully working** copy of the whole system runs in the DR region, with live data replication. In a disaster, you scale it up and switch traffic.

- RPO: seconds. RTO: minutes.
- Moderate cost; the standby can be tested continuously (for example by sending it a little real or synthetic traffic).

### 4. Multi-site active-active

Two or more regions serve **live traffic at the same time**. If one fails, the others absorb its traffic.

- RPO: near zero (with synchronous or very fast replication). RTO: near zero (traffic shifts automatically).
- Most expensive and most complex: data must be replicated between active sites, which raises conflict and consistency problems ([CAP theorem](/notes/system-design/cap-theorem/), [database replication](/notes/system-design/database-replication/)). Typical approaches: partition users by home region, use globally distributed databases (Spanner, CockroachDB, DynamoDB global tables), or accept eventual consistency for some data.

| Strategy | RPO | RTO | Relative cost | Fits |
| --- | --- | --- | --- | --- |
| Backup and restore | Hours (minutes with log shipping) | Hours–days | $ | Most non-critical systems, small teams, tight budgets |
| Pilot light | Minutes | Tens of minutes–hours | $$ | Important systems with moderate budgets |
| Warm standby | Seconds | Minutes | $$$ | Business-critical systems |
| Active-active | ~0 | ~0 | $$$$ | Large-scale, revenue-critical global services |

A small learning platform on a tight budget might reasonably choose **backup and restore** for most things (PITR backups copied to another region, infrastructure as code, a tested runbook), with a pilot-light database replica for payments if the business requires it.

## Failover and failback

**Failover** — switching to the DR site:

1. **Detect and decide.** Automatic failover is fast but risks "flapping" or split-brain on false alarms; many teams require a human decision for regional failover, with automation doing the steps.
2. **Fence the old primary** so it cannot accept writes if it comes back (avoid split-brain: two primaries accepting different writes).
3. **Promote** the DR database to primary.
4. **Start and scale** the application tier.
5. **Redirect traffic**: DNS changes (with low TTLs prepared in advance), global load balancer or anycast changes ([DNS](/notes/system-design/dns/), [CDN](/notes/system-design/cdn/)).
6. **Verify** with smoke tests and SLO dashboards, and communicate on the status page.

**Failback** — returning to the original site — is often forgotten and is just as risky. The original site's data is stale; it must be resynchronised from the new primary before traffic moves back, usually in a planned maintenance window.

## Runbooks, people and communication

Technology is only half of DR. During a real disaster, people are stressed and the usual tools may be unavailable.

- **Runbooks**: step-by-step written procedures for each scenario (region down, database deleted, ransomware), with exact commands, owners, and decision points. Store them **outside** the systems that might fail (printed copies or a separate service).
- **Roles**: incident commander, communications lead, operations lead — so people are not all doing the same thing.
- **Access**: emergency ("break-glass") credentials for the DR region that are tested and secured.
- **Communication**: a status page hosted elsewhere, templates for messages to students and partners, and contacts for providers.
- **Dependencies**: list external services (payment gateway, email, DNS, identity provider). Does your DR plan still work if one of them is the thing that failed?

## Practise: DR drills and chaos engineering

A DR plan that has never been exercised will fail on the day.

- **Tabletop exercises**: walk through a scenario on paper: "the primary database was deleted at 14:32 — what do we do, minute by minute?" Cheap, and good at finding gaps in the plan.
- **Restore drills**: actually restore backups and measure RTO and RPO against the targets.
- **Failover drills (game days)**: fail over a staging environment, or production in a planned window, to the DR site and back.
- **Chaos engineering**: deliberately inject failures (kill instances, add latency, cut off a zone, take away a dependency) to check that the system and the team respond as expected. Netflix's Chaos Monkey made this famous; tools include Chaos Mesh, LitmusChaos, Gremlin and AWS Fault Injection Service. Start in staging, with a small blast radius and a clear way to stop.

After every drill or real incident, hold a **blameless post-incident review**: what happened, what helped, what slowed us down, and which concrete actions will fix it.

## A minimal DR plan for a small platform

1. **Classify systems** by importance and agree RPO and RTO for each with the founders.
2. **Databases**: automated daily base backups + continuous WAL archiving (PITR) to object storage in **another region**, with object lock; retention of 30 days or more.
3. **Object storage**: versioning on, cross-region replication for critical buckets (certificates, submissions), deletion protection.
4. **Infrastructure as code** in Git, so the whole stack can be rebuilt in a new region.
5. **Secrets** backed up securely in a vault with recovery keys stored safely.
6. **Monthly automated restore test**, with alerts on failure and a record of restore time.
7. **Runbooks** for "restore database to a point in time", "rebuild in another region" and "ransomware", stored outside production.
8. **A twice-yearly drill**, with results reviewed and the plan updated.

## Common mistakes

- **Treating replicas as backups**, so a mistaken `DELETE` or corruption is replicated everywhere.
- **Backups in the same account, region and credentials as production**, so one attacker or one regional failure destroys both.
- **Never testing restores**, or never measuring how long they take.
- **RPO and RTO never agreed** with the business, so the "plan" matches nobody's expectations.
- **Forgetting configuration, secrets, DNS and third-party dependencies** in the plan.
- **No fencing during failover**, leading to split-brain and conflicting data.
- **Runbooks stored only in the system that just failed.**
- **Planning failover but not failback.**

## Interview questions to practise

**1. What are RPO and RTO?**
RPO is the maximum acceptable data loss measured in time — how far back the last good copy may be. RTO is the maximum acceptable time to restore service. RPO is driven by how often and how quickly data is copied; RTO by how much is prepared in advance and how automated recovery is.

**2. Why are database replicas not enough for disaster recovery?**
Replicas copy every change immediately, including accidental deletions, bad migrations and corruption, and may share the same failure domain or credentials. You also need point-in-time backups, kept separate and preferably immutable, to restore to a moment before the mistake.

**3. Describe the four DR strategies and their trade-offs.**
Backup and restore (cheap, RTO hours to days), pilot light (data replicated, app off; RTO tens of minutes to hours), warm standby (scaled-down full copy; RTO minutes), and multi-site active-active (both regions live; near-zero RPO and RTO, highest cost and consistency complexity).

**4. How would you protect backups against ransomware?**
Keep copies in a separate account and region with separate credentials, use immutable storage (object lock / WORM) with retention, encrypt backups with keys managed separately, monitor backup deletion attempts, and regularly test restores.

**5. Someone ran DELETE without WHERE on the production enrolments table 10 minutes ago. What do you do?**
Stop the bleeding (pause jobs or writes that depend on the table if needed), restore a copy of the database to a point just before the delete using PITR into a separate instance, extract the deleted rows, carefully reinsert them into production (accounting for changes since), verify, communicate, and then hold a blameless review to add safeguards such as restricted production access and reviewed migrations.

## Key takeaways

- Disaster recovery handles large, rare failures; high availability handles small, common ones.
- RPO (data loss) and RTO (downtime) are business decisions that drive cost and design.
- Replicas are not backups: use point-in-time recovery, the 3-2-1 rule and immutable, isolated copies.
- Choose a strategy — backup and restore, pilot light, warm standby or active-active — per system, matching RPO, RTO and budget.
- Plans only work if they are written down, owned and practised with restore drills, failover game days and chaos experiments.

**Next:** put reliability patterns into practice in the [Module 7 lab](/notes/system-design/lab-rate-limiter-circuit-breaker/).
