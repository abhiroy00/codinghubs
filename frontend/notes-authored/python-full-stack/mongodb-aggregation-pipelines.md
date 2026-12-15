---
title: MongoDB Aggregation Pipelines
description: An aggregation pipeline passes a stream of documents through ordered transformation stages. A training team wants campuses ranked by completed applications.
---
## The idea in one sentence

**An aggregation pipeline passes a stream of documents through ordered transformation stages.**

## A practical example

A training team wants campuses ranked by completed applications.

**Study focus** — MongoDB queries: $match, $group, $sort, aggregation pipeline

Use disposable practice data when running the database examples.

```javascript
db.apps.aggregate([
 {$match:{state:"complete"}},
 {$group:{_id:"$campus", total:{$sum:1}}},
 {$sort:{total:-1,_id:1}}
])
```

## How it works

Two complete Delhi records and one pending Delhi record contribute two. Grouping replaces original fields with the group key and accumulated values. Sorting breaks ties by campus.

### A closer look

Grouping by an absent campus can merge incomplete records into a null group. Decide whether the report needs an explicit Unknown category or should exclude incomplete rows and report their count elsewhere. When averaging a numeric field, inspect its stored type because strings supplied by a CSV import can change aggregation behaviour.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **MongoDB Aggregation Pipelines** | A report ignores late entries | Check the placement of limit before aggregation |
| [MongoDB CRUD Operations](/notes/python-full-stack/mongodb-crud-operations/) | An update reports zero changes | Compare matched and modified counters |
| [MongoDB Index Performance](/notes/python-full-stack/mongodb-index-performance/) | Global ordering ignores the compound index | Compare the query to the leading index prefix |

## Interview question

**Why filter early?**

An early match can reduce later work and may use an appropriate index.

## Practice exercise

Add a final limit of three and exclude missing campus values. Compare the result with limiting before grouping.

### Check your solution

A final limit selects the largest completed groups after counting. An early limit counts only a sample of input documents and can change which campuses appear to lead.

## Key takeaways

- Check the placement of limit before aggregation.
- An aggregation pipeline passes a stream of documents through ordered transformation stages.

## Module revision

From [Relational Databases and ACID](/notes/python-full-stack/relational-databases-and-acid/)

**What does ACID guarantee?**

Atomicity groups writes, consistency preserves declared invariants, isolation regulates concurrent visibility and durability protects committed changes.

**Next:** [MongoDB Index Performance](/notes/python-full-stack/mongodb-index-performance/).
