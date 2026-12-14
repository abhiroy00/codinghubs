---
title: "Lab: PostgreSQL vs MongoDB"
description: Model the same learning-platform app in PostgreSQL (normalized) and MongoDB (embedded documents), load realistic data, run six real access patterns in both, add indexes, read query plans, and compare updates and transactions.
---

## What you will do

You will build the data layer of a small learning platform **twice** — once in PostgreSQL, once in MongoDB — load the same data into both, and compare them on the questions a real app asks.

| Step | What you learn |
| --- | --- |
| Model the data both ways | Normalized tables vs embedded documents ([SQL](/notes/system-design/sql-databases/), [NoSQL](/notes/system-design/nosql-databases/)) |
| Load about 700,000 records | How each database ingests data |
| Run six access patterns | Which model makes which query easy |
| Add indexes and read plans | `EXPLAIN ANALYZE` and `explain("executionStats")` ([indexes](/notes/system-design/indexes-and-normalization/)) |
| Change shared data | Update anomalies from denormalization |
| Run a transaction | Atomic multi-record changes in both |

## The app and its access patterns

Entities: **users**, **instructors**, **courses** (each with modules and lessons), **enrolments** and **reviews**.

| # | Access pattern | Where the app uses it |
| --- | --- | --- |
| Q1 | Course page: a course with its instructor, modules and lessons | Every course page view |
| Q2 | "My learning": a user's enrolments with course titles, newest first | Student dashboard |
| Q3 | Top-rated courses with at least 50 reviews | Home page |
| Q4 | Courses filtered by level and maximum price | Catalogue filters |
| Q5 | An instructor changes their display name | Rare admin action |
| Q6 | Enrol a student and increase the course's student count atomically | Checkout |

Write these down before modelling — the whole lab is about designing **from access patterns**, as in the [SQL vs NoSQL](/notes/system-design/sql-vs-nosql/) note.

## Step 1 — Start both databases

`docker-compose.yml`:

```yaml
services:
  postgres:
    image: postgres:16
    environment:
      POSTGRES_USER: lab
      POSTGRES_PASSWORD: lab
      POSTGRES_DB: lms
    ports: ["5432:5432"]

  mongo:
    image: mongo:7
    command: ["--replSet", "rs0", "--bind_ip_all"]    # a replica set is required for transactions
    ports: ["27017:27017"]
```

```bash
$ docker compose up -d
$ docker compose exec mongo mongosh --quiet --eval 'rs.initiate({_id: "rs0", members: [{_id: 0, host: "localhost:27017"}]})'
```

Install the Python drivers for the loader: `pip install "psycopg[binary]" pymongo`.

## Step 2 — Model A: PostgreSQL, normalized

`schema.sql` — every fact stored once, relationships enforced:

```sql
CREATE TABLE users       (id BIGINT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE);
CREATE TABLE instructors (id BIGINT PRIMARY KEY, name TEXT NOT NULL);

CREATE TABLE courses (
    id            BIGINT PRIMARY KEY,
    title         TEXT NOT NULL,
    level         TEXT NOT NULL CHECK (level IN ('beginner', 'intermediate', 'advanced')),
    price_inr     INTEGER NOT NULL CHECK (price_inr >= 0),
    instructor_id BIGINT NOT NULL REFERENCES instructors(id),
    student_count INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE modules (
    id        BIGINT PRIMARY KEY,
    course_id BIGINT NOT NULL REFERENCES courses(id),
    position  INTEGER NOT NULL,
    title     TEXT NOT NULL
);

CREATE TABLE lessons (
    id           BIGINT PRIMARY KEY,
    module_id    BIGINT NOT NULL REFERENCES modules(id),
    position     INTEGER NOT NULL,
    title        TEXT NOT NULL,
    duration_min INTEGER NOT NULL
);

CREATE TABLE enrolments (
    user_id      BIGINT NOT NULL REFERENCES users(id),
    course_id    BIGINT NOT NULL REFERENCES courses(id),
    enrolled_at  TIMESTAMPTZ NOT NULL,
    progress_pct INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (user_id, course_id)
);

CREATE TABLE reviews (
    id         BIGSERIAL PRIMARY KEY,
    user_id    BIGINT NOT NULL REFERENCES users(id),
    course_id  BIGINT NOT NULL REFERENCES courses(id),
    rating     SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
    created_at TIMESTAMPTZ NOT NULL
);
```

```bash
$ docker compose exec -T postgres psql -U lab -d lms < schema.sql
```

## Step 3 — Model B: MongoDB, shaped by access patterns

| Collection | Shape | Why |
| --- | --- | --- |
| `courses` | Course + **embedded** instructor `{id, name}` + **embedded** `modules[].lessons[]` + `rating: {count, sum}` + `student_count` | Q1 becomes a single document read; modules and lessons are bounded and always read with the course |
| `enrolments` | Separate documents `{user_id, course_id, course_title, enrolled_at, progress_pct}` | Unbounded per user and per course, so **referenced**, with the course title **copied** for Q2 |
| `reviews` | Separate documents | Unbounded; the course keeps a running rating summary for Q3 |
| `users` | One document per user | Read independently |

A course document looks like this:

```json
{
  "_id": 17,
  "title": "Course 17",
  "level": "intermediate",
  "price_inr": 32000,
  "instructor": { "id": 4, "name": "Instructor 4" },
  "student_count": 0,
  "rating": { "count": 0, "sum": 0 },
  "modules": [
    { "position": 1, "title": "Module 1",
      "lessons": [ { "position": 1, "title": "Lesson 1", "duration_min": 14 } ] }
  ]
}
```

## Step 4 — Load the same data into both

`seed.py` generates one dataset and writes it to both databases: 50,000 users, 40 instructors, 200 courses × 10 modules × 5 lessons, about 500,000 enrolments and 100,000 reviews.

```python
import random
from datetime import datetime, timedelta, timezone

import psycopg
from pymongo import MongoClient

random.seed(7)
NOW = datetime(2026, 12, 1, tzinfo=timezone.utc)
LEVELS = ["beginner", "intermediate", "advanced"]

users = [(i, f"User {i}", f"user{i}@example.com") for i in range(1, 50_001)]
instructors = [(i, f"Instructor {i}") for i in range(1, 41)]
courses = [(i, f"Course {i}", random.choice(LEVELS), random.randrange(5_000, 60_001, 500),
            random.randint(1, 40)) for i in range(1, 201)]

modules, lessons = [], []
for course_id in range(1, 201):
    for m in range(1, 11):
        module_id = course_id * 100 + m
        modules.append((module_id, course_id, m, f"Module {m}"))
        for l in range(1, 6):
            lessons.append((module_id * 10 + l, module_id, l, f"Lesson {l}", random.randint(5, 30)))

enrolments = {}
while len(enrolments) < 500_000:
    key = (random.randint(1, 50_000), random.randint(1, 200))
    enrolments[key] = (NOW - timedelta(minutes=random.randint(0, 525_600)), random.randint(0, 100))
reviews = [(user_id, course_id, random.choices([1, 2, 3, 4, 5], [1, 1, 3, 6, 9])[0], enrolled + timedelta(days=3))
           for (user_id, course_id), (enrolled, _) in random.sample(list(enrolments.items()), 100_000)]

# ---- PostgreSQL ----
with psycopg.connect("postgresql://lab:lab@localhost:5432/lms") as pg, pg.cursor() as cur:
    for table, columns, rows in [
        ("users", "id, name, email", users),
        ("instructors", "id, name", instructors),
        ("courses", "id, title, level, price_inr, instructor_id", courses),
        ("modules", "id, course_id, position, title", modules),
        ("lessons", "id, module_id, position, title, duration_min", lessons),
        ("enrolments", "user_id, course_id, enrolled_at, progress_pct",
         [(u, c, at, p) for (u, c), (at, p) in enrolments.items()]),
        ("reviews", "user_id, course_id, rating, created_at", reviews),
    ]:
        with cur.copy(f"COPY {table} ({columns}) FROM STDIN") as copy:
            for row in rows:
                copy.write_row(row)
    cur.execute("""UPDATE courses c SET student_count = e.n
                   FROM (SELECT course_id, COUNT(*) n FROM enrolments GROUP BY course_id) e
                   WHERE e.course_id = c.id""")
    cur.execute("ANALYZE")

# ---- MongoDB ----
db = MongoClient("mongodb://localhost:27017/?directConnection=true").lms
db.drop_collection("users"); db.drop_collection("courses")
db.drop_collection("enrolments"); db.drop_collection("reviews")
instructor_name = dict(instructors)
title = {c[0]: c[1] for c in courses}
lessons_by_module = {}
for lesson_id, module_id, position, lesson_title, duration in lessons:
    lessons_by_module.setdefault(module_id, []).append(
        {"position": position, "title": lesson_title, "duration_min": duration})
ratings = {}
for _, course_id, rating, _ in reviews:
    count, total = ratings.get(course_id, (0, 0))
    ratings[course_id] = (count + 1, total + rating)
students = {}
for (_, course_id) in enrolments:
    students[course_id] = students.get(course_id, 0) + 1

db.users.insert_many([{"_id": i, "name": n, "email": e} for i, n, e in users])
db.courses.insert_many([{
    "_id": cid, "title": t, "level": level, "price_inr": price,
    "instructor": {"id": iid, "name": instructor_name[iid]},
    "student_count": students.get(cid, 0),
    "rating": {"count": ratings.get(cid, (0, 0))[0], "sum": ratings.get(cid, (0, 0))[1]},
    "modules": [{"position": m, "title": mt, "lessons": lessons_by_module[mid]}
                for mid, c2, m, mt in modules if c2 == cid],
} for cid, t, level, price, iid in courses])
db.enrolments.insert_many([{"user_id": u, "course_id": c, "course_title": title[c],
                            "enrolled_at": at, "progress_pct": p}
                           for (u, c), (at, p) in enrolments.items()])
db.reviews.insert_many([{"user_id": u, "course_id": c, "rating": r, "created_at": at}
                        for u, c, r, at in reviews])
print("loaded")
```

```bash
$ python seed.py
```

## Step 5 — Run the six access patterns

Run each query in **psql** (`docker compose exec postgres psql -U lab -d lms`) and **mongosh** (`docker compose exec mongo mongosh lms`). Prefix SQL with `EXPLAIN ANALYZE`; append `.explain("executionStats")` in MongoDB to see the plan and timing.

### Q1 — Course page

```sql
SELECT c.title, i.name AS instructor, m.position AS module, l.position AS lesson, l.title, l.duration_min
FROM courses c
JOIN instructors i ON i.id = c.instructor_id
JOIN modules m     ON m.course_id = c.id
JOIN lessons l     ON l.module_id = m.id
WHERE c.id = 17
ORDER BY m.position, l.position;
```

```javascript
db.courses.findOne({ _id: 17 })
```

MongoDB returns the whole page in one indexed document read; PostgreSQL joins four tables (fast with indexes on `modules.course_id` and `lessons.module_id`, which you will add in Step 6). **Embedding wins for "read a whole aggregate".**

### Q2 — "My learning"

```sql
SELECT c.title, e.progress_pct, e.enrolled_at
FROM enrolments e JOIN courses c ON c.id = e.course_id
WHERE e.user_id = 4821
ORDER BY e.enrolled_at DESC
LIMIT 20;
```

```javascript
db.enrolments.find({ user_id: 4821 }, { course_title: 1, progress_pct: 1, enrolled_at: 1 })
  .sort({ enrolled_at: -1 }).limit(20)
```

Note that the primary key `(user_id, course_id)` already makes the PostgreSQL filter on `user_id` indexable, but not the sort. MongoDB has **no index yet** on `user_id` — check the plan: `COLLSCAN` (a full scan over 500,000 documents).

### Q3 — Top-rated courses (at least 50 reviews)

```sql
SELECT c.title, ROUND(AVG(r.rating), 2) AS avg_rating, COUNT(*) AS reviews
FROM reviews r JOIN courses c ON c.id = r.course_id
GROUP BY c.title
HAVING COUNT(*) >= 50
ORDER BY avg_rating DESC
LIMIT 10;
```

```javascript
db.courses.aggregate([
  { $match: { "rating.count": { $gte: 50 } } },
  { $project: { title: 1, reviews: "$rating.count", avg_rating: { $round: [{ $divide: ["$rating.sum", "$rating.count"] }, 2] } } },
  { $sort: { avg_rating: -1 } },
  { $limit: 10 }
])
```

PostgreSQL computes the answer from 100,000 review rows on every call; MongoDB reads 200 pre-summarised documents because we **denormalized** the rating summary. (PostgreSQL could do the same with summary columns — that is a modelling choice, not a database feature.)

### Q4 — Catalogue filter

```sql
SELECT id, title, price_inr FROM courses
WHERE level = 'beginner' AND price_inr <= 20000
ORDER BY price_inr;
```

```javascript
db.courses.find({ level: "beginner", price_inr: { $lte: 20000 } }, { title: 1, price_inr: 1 }).sort({ price_inr: 1 })
```

With only 200 courses both are instant; at catalogue scale both need a compound index `(level, price_inr)`.

## Step 6 — Add indexes and compare plans

```sql
CREATE INDEX idx_modules_course       ON modules (course_id);
CREATE INDEX idx_lessons_module       ON lessons (module_id);
CREATE INDEX idx_enrolments_user_time ON enrolments (user_id, enrolled_at DESC);
CREATE INDEX idx_reviews_course       ON reviews (course_id);
CREATE INDEX idx_courses_level_price  ON courses (level, price_inr);
```

```javascript
db.enrolments.createIndex({ user_id: 1, enrolled_at: -1 })
db.enrolments.createIndex({ course_id: 1 })
db.reviews.createIndex({ course_id: 1 })
db.courses.createIndex({ level: 1, price_inr: 1 })
```

Re-run Q1–Q4 with plans. In PostgreSQL look for `Index Scan` replacing `Seq Scan`; in MongoDB look for `IXSCAN` replacing `COLLSCAN`, and compare `totalDocsExamined` with `nReturned` — ideally they are close. Record the execution times before and after.

## Step 7 — Q5: change shared data

An instructor changes their display name.

```sql
UPDATE instructors SET name = 'Dr. Instructor 4' WHERE id = 4;   -- one row; every join sees it immediately
```

```javascript
db.courses.updateMany({ "instructor.id": 4 }, { $set: { "instructor.name": "Dr. Instructor 4" } })
```

The MongoDB update touches **every course** of that instructor, because the name was copied into each one. Now imagine the name had also been copied into 500,000 enrolment documents: one small change becomes a large, slow, possibly partial update. This is the **update anomaly** from the normalization note — the price of the fast Q1. Write down how many documents were modified.

## Step 8 — Q6: an atomic enrolment

Both databases must insert an enrolment **and** increment the course's `student_count`, all or nothing.

```sql
BEGIN;
INSERT INTO enrolments (user_id, course_id, enrolled_at) VALUES (123, 17, now());
UPDATE courses SET student_count = student_count + 1 WHERE id = 17;
COMMIT;
```

Run the `INSERT` a second time inside a new transaction: the primary key rejects the duplicate and the whole transaction rolls back — the counter is never wrongly incremented.

In MongoDB, a multi-document transaction (this is why the replica set was started):

```javascript
const session = db.getMongo().startSession()
const lms = session.getDatabase("lms")
session.startTransaction()
try {
  lms.enrolments.insertOne({ user_id: 123, course_id: 17, course_title: "Course 17",
                             enrolled_at: new Date(), progress_pct: 0 })
  lms.courses.updateOne({ _id: 17 }, { $inc: { student_count: 1 } })
  session.commitTransaction()
} catch (error) {
  session.abortTransaction()
  print("rolled back: " + error)
} finally {
  session.endSession()
}
```

Notice that MongoDB happily accepts a **second** enrolment for the same user and course — until you add the rule the SQL schema had from the start:

```javascript
db.enrolments.createIndex({ user_id: 1, course_id: 1 }, { unique: true })
```

(If duplicates already exist, the index build fails — clean them up first. In real systems, add such constraints *before* data arrives.)

## Record your results

| Query | PostgreSQL time (no index → index) | MongoDB time (no index → index) | Which model fits better, and why |
| --- | --- | --- | --- |
| Q1 Course page | | | |
| Q2 My learning | | | |
| Q3 Top rated | | | |
| Q4 Catalogue filter | | | |
| Q5 Rename instructor | rows changed: | documents changed: | |
| Q6 Atomic enrolment | | | |

### Questions for your report

1. Which queries became fast simply by adding the right index, in both databases?
2. Where did MongoDB's embedding help, and where did its duplication hurt?
3. Q3: rewrite the PostgreSQL version using summary columns on `courses`, updated in the same transaction as each review. What do you gain and what must you now keep in sync?
4. Which integrity rules did PostgreSQL enforce automatically that you had to add or code yourself in MongoDB?
5. If this platform grew to 50 million enrolments a year and 5,000 enrolments per second at peak, which design would you change, and how (replicas, caching, sharding)?
6. For **this** app, which database would you choose as the source of truth? Justify it from the access patterns, not from popularity.

## Clean up

```bash
$ docker compose down -v
```

## Key takeaways

- Model from access patterns: the "right" schema depends on which questions must be fast.
- Embedding makes whole-aggregate reads trivial but turns shared-data updates into many writes.
- Normalized tables keep each fact in one place; joins and indexes keep reads fast.
- Indexes matter equally in both worlds — read the plans.
- Integrity rules (uniqueness, references, checks) come free in SQL and must be added deliberately in document stores.

**Next module:** Module 4 asks what happens when data lives on many machines at once — consistency, transactions, sharding and consistent hashing.
