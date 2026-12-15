---
title: Relational Schema Design
description: A useful schema preserves historical facts and makes invalid business states hard to represent. A store changes its current price after a student buys a textbook.
---
## The idea in one sentence

**A useful schema preserves historical facts and makes invalid business states hard to represent.**

## A practical example

A store changes its current price after a student buys a textbook.

**Study focus** — Database design for real applications

Use disposable practice data when running the database examples.

```sql
CREATE TEMP TABLE order_lines (
 order_id bigint, product_id bigint,
 quantity int NOT NULL CHECK (quantity > 0),
 unit_paise bigint NOT NULL CHECK (unit_paise >= 0),
 PRIMARY KEY(order_id, product_id));
```

## How it works

Two units at 25000 paise remain worth 50000 paise after a catalogue revision. Add foreign keys to orders and products in the complete schema.

### A closer look

When two lines carry the same product but different negotiated discounts, a key containing only order and product suppresses a legitimate second line. Introduce a line number unique within the order and keep product as a reference. Decide how refunds refer to those lines and which values must remain available after a product is retired.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Relational Schema Design** | Older invoices change after repricing | Store agreed unit price on each order line |
| [Normalization and ER Diagrams](/notes/python-full-stack/normalization-and-er-diagrams/) | Dropping a registration loses a course | Separate course facts from enrolment records |
| [MongoDB Documents and BSON](/notes/python-full-stack/mongodb-documents-and-bson/) | A document grows without limit | Move independently paginated history to another collection |

## Interview question

**Why store a price twice?**

The current listing and the agreed transaction price describe different moments and may legitimately differ.

## Practice exercise

Model discounted lines for the same product within one order. Decide whether the composite key remains sufficient.

### Check your solution

A line number within each order distinguishes the two discounts. A refund can now identify one purchased line even if another line references the same product.

## Key takeaways

- Store agreed unit price on each order line.
- A useful schema preserves historical facts and makes invalid business states hard to represent.

## Module revision

From [MongoDB Aggregation Pipelines](/notes/python-full-stack/mongodb-aggregation-pipelines/)

**Why filter early?**

An early match can reduce later work and may use an appropriate index.

**Next:** [MongoDB Documents and BSON](/notes/python-full-stack/mongodb-documents-and-bson/).
