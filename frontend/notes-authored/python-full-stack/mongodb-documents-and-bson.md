---
title: MongoDB Documents and BSON
description: MongoDB stores BSON documents in collections and supports embedded objects and arrays. A course page always reads its title and short module list together.
---
## The idea in one sentence

**MongoDB stores BSON documents in collections and supports embedded objects and arrays.**

## A practical example

A course page always reads its title and short module list together.

**Study focus** — MongoDB: document model, collections, BSON

Use disposable practice data when running the database examples.

```javascript
db.courses.insertOne({slug:"web", modules:[{name:"HTML", hours:4}]})
db.courses.find({"modules.name":"HTML"}, {slug:1,_id:0})
```

## How it works

Dot notation reaches the nested name. The projection returns only the web slug. BSON can preserve values such as dates and object identifiers in addition to common JSON shapes.

### A closer look

An embedded address can represent a historical shipping snapshot while a profile reference represents the customer's current address. The two serve different purposes even if the original values match. Updating a profile should not rewrite old shipments. Describe each embedded document as either current state or captured history before choosing an update strategy.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **MongoDB Documents and BSON** | A document grows without limit | Move independently paginated history to another collection |
| [Relational Schema Design](/notes/python-full-stack/relational-schema-design/) | Older invoices change after repricing | Store agreed unit price on each order line |
| [MongoDB CRUD Operations](/notes/python-full-stack/mongodb-crud-operations/) | An update reports zero changes | Compare matched and modified counters |

## Interview question

**When does embedding become awkward?**

Unbounded activity histories grow independently and often need separate pagination and retention.

## Practice exercise

Model learner comments in another collection and identify the field that connects each comment to its course.

### Check your solution

Each comment needs a stable course reference and an ordering key. An empty course remains valid and the comments can be paginated without loading the complete discussion.

## Key takeaways

- Move independently paginated history to another collection.
- MongoDB stores BSON documents in collections and supports embedded objects and arrays.

## Module revision

From [MongoDB Index Performance](/notes/python-full-stack/mongodb-index-performance/)

**Why avoid indexing every property?**

Each extra index consumes storage and adds maintenance work on writes.

**Next:** [MongoDB CRUD Operations](/notes/python-full-stack/mongodb-crud-operations/).
