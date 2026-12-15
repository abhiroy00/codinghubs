---
title: Views, Procedures and Triggers
description: Views name queries, procedures expose callable operations and triggers respond automatically to database events. Staff want one definition of an active enrolment across several reports.
---
## The idea in one sentence

**Views name queries, procedures expose callable operations and triggers respond automatically to database events.**

## A practical example

Staff want one definition of an active enrolment across several reports.

**Study focus** — Views, Stored Procedures, Triggers

Use disposable practice data when running the database examples.

```sql
CREATE VIEW active_enrolments AS
SELECT student_id, course_id FROM enrolments WHERE ended_at IS NULL;
SELECT count(*) FROM active_enrolments;
```

## How it works

The ordinary view evaluates its underlying query when read. Ending an enrolment changes the next count. A procedure might archive old rows and a trigger might record each transition.

### A closer look

An ordinary view does not save the result set like a report file. A materialized view does retain computed data but needs refresh planning. Consider a daily campus summary that tolerates overnight staleness. A materialized result may reduce repeated aggregation, provided the dashboard clearly states the time of the most recent successful refresh.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Views, Procedures and Triggers** | Old summary data remains visible | Check materialized view refresh timing |
| [Transactions and Isolation Levels](/notes/python-full-stack/transactions-and-isolation-levels/) | Two requests confirm the final seat | Condition the allocation and verify affected rows |
| [SQL Window Functions](/notes/python-full-stack/sql-window-functions/) | Tied scores get different ranks | Keep display tie breakers out of the ranking expression |

## Interview question

**What is the cost of automatic triggers?**

Hidden work increases write latency and makes transaction behaviour harder to follow.

## Practice exercise

Sketch an audit record containing old state, new state and change time. Decide which logic belongs in a view.

### Check your solution

The view should describe reusable selection logic. The audit record must retain both states after the original row changes again, so it requires separate durable storage.

## Key takeaways

- Check materialized view refresh timing.
- Views name queries, procedures expose callable operations and triggers respond automatically to database events.

## Module revision

From [Normalization and ER Diagrams](/notes/python-full-stack/normalization-and-er-diagrams/)

**Why retain joined_at on Registration?**

The date describes a specific learner-course relationship and depends on the whole pair.

**Next:** [SQL Window Functions](/notes/python-full-stack/sql-window-functions/).
