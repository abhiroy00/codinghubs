---
title: Normalization and ER Diagrams
description: Normalization separates facts according to the keys that determine them. A spreadsheet repeats the same mentor phone number for hundreds of course registrations.
---
## The idea in one sentence

**Normalization separates facts according to the keys that determine them.**

## A practical example

A spreadsheet repeats the same mentor phone number for hundreds of course registrations.

**Study focus** — Normalization: 1NF, 2NF, 3NF; ER diagrams

Use disposable practice data when running the database examples.

```text
Student(id, name)
Mentor(id, phone)
Course(id, mentor_id)
Registration(student_id, course_id, joined_at)
```

## How it works

First normal form removes repeating groups. Second normal form moves student names away from the composite registration key. Third normal form stores the mentor phone beside its actual determinant.

### A closer look

Normalization also prevents insertion and deletion anomalies. If the only record of a course is a student's registration, there is no place to store a new course before anyone enrols. Removing the final registration can erase course information unintentionally. Separate course records let an empty class remain available for future registration.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Normalization and ER Diagrams** | Dropping a registration loses a course | Separate course facts from enrolment records |
| [PostgreSQL UUID, JSONB and Arrays](/notes/python-full-stack/postgresql-uuid-jsonb-and-arrays/) | A JSON property is missing | Check type, key spelling and null semantics |
| [Relational Schema Design](/notes/python-full-stack/relational-schema-design/) | Older invoices change after repricing | Store agreed unit price on each order line |

## Interview question

**Why retain joined_at on Registration?**

The date describes a specific learner-course relationship and depends on the whole pair.

## Practice exercise

Draw the cardinalities. Change the design for repeated enrolments in separate semesters and revise the unique key.

### Check your solution

Introduce a semester key or an offering record. The same person can join separate offerings while a uniqueness constraint prevents duplicate enrolment in one offering.

## Key takeaways

- Separate course facts from enrolment records.
- Normalization separates facts according to the keys that determine them.

## Module revision

From [MongoDB CRUD Operations](/notes/python-full-stack/mongodb-crud-operations/)

**Why can matchedCount exceed modifiedCount?**

Setting an existing value again matches the document without changing its content.

**Next:** [Relational Schema Design](/notes/python-full-stack/relational-schema-design/).
