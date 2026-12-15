---
title: MongoDB Index Performance
description: A compound index arranges document keys to support a particular filter and ordering pattern. A feed lists a student's newest saved lessons first.
---
## The idea in one sentence

**A compound index arranges document keys to support a particular filter and ordering pattern.**

## A practical example

A feed lists a student's newest saved lessons first.

**Study focus** — Indexing in MongoDB; performance tuning

Use disposable practice data when running the database examples.

```javascript
db.saved.createIndex({student:1, created:-1})
db.saved.find({student:8}).sort({created:-1}).limit(10).explain("executionStats")
```

## How it works

Compare nReturned, totalKeysExamined and totalDocsExamined on representative practice data. A useful plan can locate a student's entries in time order and stop early.

### A closer look

A compound index supports a useful left prefix. An index beginning with student and followed by time is well suited to a particular learner's recent items. If the workload switches to all learners ordered by creation time, a separate time-first index may be justified. Confirm the second query is frequent enough to pay the additional storage cost.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **MongoDB Index Performance** | Global ordering ignores the compound index | Compare the query to the leading index prefix |
| [MongoDB Aggregation Pipelines](/notes/python-full-stack/mongodb-aggregation-pipelines/) | A report ignores late entries | Check the placement of limit before aggregation |
| [Python MongoDB Drivers](/notes/python-full-stack/python-mongodb-drivers/) | Debugging consumes visible results | Use a separate query or a bounded materialised page |

## Interview question

**Why avoid indexing every property?**

Each extra index consumes storage and adds maintenance work on writes.

## Practice exercise

Compare this query with a global chronological feed. Identify which leading field no longer has an equality constraint.

### Check your solution

The leading student key is unconstrained in a global feed. Compare examined keys and documents before proposing a second index with time first.

## Key takeaways

- Compare the query to the leading index prefix.
- A compound index arranges document keys to support a particular filter and ordering pattern.

## Module revision

From [PostgreSQL and pgAdmin Setup](/notes/python-full-stack/postgresql-and-pgadmin-setup/)

**Why can a table disappear between tools?**

Different server ports, databases or schema search paths can resolve the same name differently.

**Next:** [Python MongoDB Drivers](/notes/python-full-stack/python-mongodb-drivers/).
