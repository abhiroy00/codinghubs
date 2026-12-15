---
title: MongoDB CRUD Operations
description: MongoDB combines a filter with an operation to select and change documents. A learner bookmarks a course and later marks it complete.
---
## The idea in one sentence

**MongoDB combines a filter with an operation to select and change documents.**

## A practical example

A learner bookmarks a course and later marks it complete.

**Study focus** — MongoDB CRUD: insertOne, find, updateOne, deleteOne

Use disposable practice data when running the database examples.

```javascript
db.practice.insertOne({_id:7, done:false, title:"SQL"})
db.practice.updateOne({_id:7}, {$set:{done:true}})
db.practice.find({_id:7})
db.practice.deleteOne({_id:7})
```

## How it works

Use a disposable practice collection. The update preserves title and changes done. The query shows both fields before deletion removes exactly the sample ID.

### A closer look

An update with upsert enabled can create a new document when no existing record matches. This helps an import that should insert missing records, but a spelling error in the filter can generate unwanted records. Enforce an appropriate unique index and inspect upserted identifiers separately from counts of existing records modified.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **MongoDB CRUD Operations** | An update reports zero changes | Compare matched and modified counters |
| [MongoDB Documents and BSON](/notes/python-full-stack/mongodb-documents-and-bson/) | A document grows without limit | Move independently paginated history to another collection |
| [MongoDB Aggregation Pipelines](/notes/python-full-stack/mongodb-aggregation-pipelines/) | A report ignores late entries | Check the placement of limit before aggregation |

## Interview question

**Why can matchedCount exceed modifiedCount?**

Setting an existing value again matches the document without changing its content.

## Practice exercise

Repeat the update before deleting. Compare the returned counters and design a useful message for an already completed course.

### Check your solution

The first change should match one and modify one. Repeating it matches the same document but modifies zero. Deletion should remove exactly the specified practice document.

## Key takeaways

- Compare matched and modified counters.
- MongoDB combines a filter with an operation to select and change documents.

## Module revision

From [Python MongoDB Drivers](/notes/python-full-stack/python-mongodb-drivers/)

**How does older Motor code differ?**

Asynchronous operations use await and async cursor iteration. Check the corresponding async PyMongo interface when updating the driver.

**Next:** [MongoDB Aggregation Pipelines](/notes/python-full-stack/mongodb-aggregation-pipelines/).
