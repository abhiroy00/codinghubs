---
title: PostgreSQL and MongoDB Queries
description: Design relational tables and document collections for applications. Compare joins, window functions, indexes and MongoDB aggregation with sample data.
---
An employer has two vacancies. Three students applied to the first and nobody applied to the second. The dashboard must show both vacancies. Starting the query from applications silently loses the empty vacancy.

## Draw the relationships first

In an entity relationship diagram, a job has many applications and a student has many applications. Each application connects exactly one of each. The pair identifies one submission under a single-attempt policy.

First normal form keeps one value per field in this design. Second normal form moves the job title out of the application because it depends only on the job ID. Third normal form puts employer contact details with the employer instead of repeating them through the job's employer reference.

Install PostgreSQL, register a local server in pgAdmin and open Query Tool on a disposable practice database. Run the following once.

```sql
CREATE TABLE jobs (id integer PRIMARY KEY, title text NOT NULL);
CREATE TABLE applications (
  job_id integer REFERENCES jobs(id),
  student_id integer,
  score integer CHECK (score BETWEEN 0 AND 100),
  PRIMARY KEY (job_id, student_id)
);
INSERT INTO jobs VALUES (1, 'Python'), (2, 'React');
INSERT INTO applications VALUES (1, 7, 80), (1, 8, 90), (1, 9, 90);

SELECT j.title, COUNT(a.student_id) AS total, AVG(a.score) AS mean
FROM jobs j LEFT JOIN applications a ON a.job_id = j.id
GROUP BY j.id, j.title
ORDER BY total DESC, j.id;
```

Python returns three and approximately 86.67. React returns zero and a null average. A left join supplies a placeholder row for the unmatched job. `COUNT(*)` would incorrectly count that row. To count only scores above 85 while preserving React, put the score condition in the join's ON clause. A WHERE filter on that score would discard the placeholder.

## Read results at the right level

An inner join keeps matches. Right and full outer joins preserve unmatched right rows or both sides respectively. A self join can connect employees to managers. A cross join produces every pair of jobs and campus locations.

WHERE filters rows before grouping. HAVING filters groups such as `HAVING COUNT(*) >= 2`. SUM, MIN and MAX answer different questions about the scores. Always add a deterministic tie breaker before LIMIT and OFFSET.

```sql
WITH ranked AS (
  SELECT *, RANK() OVER (
    PARTITION BY job_id ORDER BY score DESC NULLS LAST
  ) AS place
  FROM applications WHERE score IS NOT NULL
)
SELECT student_id FROM ranked WHERE place = 1 ORDER BY student_id;
```

The CTE names an intermediate result that could also be a subquery. Both 8 and 9 win. ROW_NUMBER with student ID as a tie breaker picks exactly one. LAG and LEAD access adjacent rows in a defined order without collapsing them.

## Changes, consistency and speed

CREATE and ALTER define structure. TRUNCATE removes all rows and DROP removes the object. INSERT, UPDATE and DELETE change records. SELECT reads them. Wrap related writes in a transaction. Atomicity keeps partial changes out, consistency preserves declared rules, isolation controls concurrent visibility and durability protects committed work. A read followed by a write can race under Read Committed. Use a conditional update and check affected rows, or choose stronger isolation with retry handling.

A composite B-tree on `(job_id, score DESC)` may help ordered lookups for a given job. Compare actual rows and timing with EXPLAIN ANALYZE on a SELECT using representative data. Small tables often favour scans. Views name reusable queries, stored procedures group operations and triggers react to writes. UUIDs suit distributed identifiers. JSONB and arrays can hold variable attributes, while independently managed skills often deserve a relation.

## Model a document in MongoDB

A collection holds BSON documents. A job snapshot can embed skills read together. Avoid growing a single employer document with every application. Use a separate collection and a unique compound index for the pair.

```javascript
db.apps.insertOne({job: 1, student: 7, state: "new"})
db.apps.updateOne({job: 1, student: 7}, {$set: {state: "reviewed"}})
db.apps.find({student: 7})
db.apps.aggregate([
  {$match: {state: "reviewed"}},
  {$group: {_id: "$job", total: {$sum: 1}}},
  {$sort: {total: -1}}
])
```

The pipeline returns one reviewed application. Test `deleteOne` against that exact sample pair. Compare documents examined before and after an index on the filter. In Python use PyMongo's collection methods. When reading older Motor code, identify awaited calls and asynchronous cursor iteration before migrating to an async PyMongo client.

**Lab** Design the order and order-line tables for a React and DRF shop. Freeze the unit price on each line. Change the catalogue price, then prove an old invoice still totals correctly. Use simulated Stripe events and local media for the exercise.

## Lessons in this module

1. [Relational Databases and ACID](/notes/python-full-stack/relational-databases-and-acid/)
2. [PostgreSQL and pgAdmin Setup](/notes/python-full-stack/postgresql-and-pgadmin-setup/)
3. [SQL Data Definition Language](/notes/python-full-stack/sql-data-definition-language/)
4. [SQL Insert, Read, Update, Delete](/notes/python-full-stack/sql-insert-read-update-delete/)
5. [SQL Filtering and Pagination](/notes/python-full-stack/sql-filtering-and-pagination/)
6. [SQL Aggregate Functions](/notes/python-full-stack/sql-aggregate-functions/)
7. [SQL Joins Explained](/notes/python-full-stack/sql-joins-explained/)
8. [Subqueries and SQL CTEs](/notes/python-full-stack/subqueries-and-sql-ctes/)
9. [PostgreSQL Indexes and Query Plans](/notes/python-full-stack/postgresql-indexes-and-query-plans/)
10. [Transactions and Isolation Levels](/notes/python-full-stack/transactions-and-isolation-levels/)
11. [Views, Procedures and Triggers](/notes/python-full-stack/views-procedures-and-triggers/)
12. [SQL Window Functions](/notes/python-full-stack/sql-window-functions/)
13. [PostgreSQL UUID, JSONB and Arrays](/notes/python-full-stack/postgresql-uuid-jsonb-and-arrays/)
14. [Normalization and ER Diagrams](/notes/python-full-stack/normalization-and-er-diagrams/)
15. [Relational Schema Design](/notes/python-full-stack/relational-schema-design/)
16. [MongoDB Documents and BSON](/notes/python-full-stack/mongodb-documents-and-bson/)
17. [MongoDB CRUD Operations](/notes/python-full-stack/mongodb-crud-operations/)
18. [MongoDB Aggregation Pipelines](/notes/python-full-stack/mongodb-aggregation-pipelines/)
19. [MongoDB Index Performance](/notes/python-full-stack/mongodb-index-performance/)
20. [Python MongoDB Drivers](/notes/python-full-stack/python-mongodb-drivers/)

**Next:** [Relational Databases and ACID](/notes/python-full-stack/relational-databases-and-acid/).
