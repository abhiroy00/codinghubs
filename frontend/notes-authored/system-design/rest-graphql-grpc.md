---
title: REST, GraphQL and gRPC
description: The three main API styles compared in depth — REST resources, methods, status codes, pagination, versioning and idempotency; GraphQL schemas, resolvers, the N+1 problem and query limits; gRPC with Protocol Buffers, HTTP/2 and streaming — and how to choose between them for public, mobile and internal APIs.
---

## The idea in one sentence

**REST, GraphQL and gRPC are three ways for programs to talk over a network: REST exposes resources at URLs using standard HTTP methods, GraphQL exposes one endpoint where the client asks for exactly the fields it needs, and gRPC lets services call each other's functions using compact binary messages over HTTP/2.**

None is "best". REST dominates public web APIs, GraphQL shines for complex client screens, and gRPC is popular for fast service-to-service communication.

## A real-life picture: three ways to order food

- **REST is a restaurant with a fixed menu.** Each dish (resource) has its own number: "dish 17", "dish 17's reviews". You order standard items in standard ways. Simple, predictable, and any waiter understands it — but you might get a full thali when you wanted only the dal, or need several orders to get everything.
- **GraphQL is a build-your-own-plate counter.** You hand over one slip listing exactly what you want: "dal, two rotis, no rice, and the chef's name". One trip, nothing extra — but the kitchen needs to handle any combination, and a greedy slip can overload it.
- **gRPC is the kitchen's internal intercom.** Chefs call each other with short coded instructions ("T4-PANEER-2") defined in a shared codebook. Extremely fast and precise between staff who share the codebook — not something customers would use.

---

## REST

**REST (Representational State Transfer)** models the API as **resources** (nouns) identified by URLs, manipulated with standard HTTP methods.

```text
GET    /v1/courses                     list courses
GET    /v1/courses/17                  one course
POST   /v1/courses                     create a course
PATCH  /v1/courses/17                  change some fields
PUT    /v1/courses/17                  replace the course
DELETE /v1/courses/17                  delete it
GET    /v1/courses/17/batches          batches of course 17 (a sub-resource)
POST   /v1/batches/204/enrolments      enrol in batch 204
```

### HTTP methods and their guarantees

| Method | Purpose | Safe (no change) | Idempotent (repeat = same effect) |
| --- | --- | --- | --- |
| GET | Read | Yes | Yes |
| POST | Create / trigger an action | No | **No** |
| PUT | Replace entirely | No | Yes |
| PATCH | Partial update | No | Not necessarily |
| DELETE | Remove | No | Yes |

Idempotency matters for retries: a client or gateway can safely retry a timed-out GET, PUT or DELETE. Retrying a POST (create payment) can create duplicates — so make important POSTs idempotent with an **`Idempotency-Key` header**: the server stores the key with the result and returns the same result for a repeated key (Module 7 covers this in depth).

### Status codes that matter

| Code | Meaning | Use when |
| --- | --- | --- |
| 200 OK | Success with body | GET, PATCH |
| 201 Created | Resource created | POST, with a `Location` header |
| 204 No Content | Success, no body | DELETE |
| 400 Bad Request | Malformed or invalid input | Validation errors |
| 401 Unauthorized | Not authenticated | Missing or invalid token |
| 403 Forbidden | Authenticated but not allowed | Student accessing another batch |
| 404 Not Found | No such resource | Also often used instead of 403 to avoid revealing existence |
| 409 Conflict | State conflict | Already enrolled; version mismatch |
| 422 Unprocessable Content | Semantically invalid | Some APIs use this for validation errors |
| 429 Too Many Requests | Rate limited | With `Retry-After` |
| 500 / 502 / 503 / 504 | Server, bad gateway, unavailable, timeout | Server-side failures (clients may retry with backoff) |

Return errors in a **consistent format** (for example RFC 9457 "problem details"):

```json
{
  "type": "https://api.example.com/errors/already-enrolled",
  "title": "Already enrolled",
  "status": 409,
  "detail": "Student 5012 is already enrolled in batch 204.",
  "instance": "/v1/batches/204/enrolments"
}
```

### Pagination

Never return unbounded lists.

| Style | Request | Pros | Cons |
| --- | --- | --- | --- |
| **Offset** | `?limit=20&offset=40` | Simple; jump to page N | Slow for large offsets (database still scans skipped rows); items shift when data changes |
| **Cursor / keyset** | `?limit=20&after=eyJpZCI6ODgxMjN9` | Fast at any depth; stable under inserts | No jumping to page N |

Keyset pagination in SQL uses the last seen key: `WHERE (created_at, id) < (:last_created_at, :last_id) ORDER BY created_at DESC, id DESC LIMIT 20`, served by an index on `(created_at, id)` ([indexes and normalisation](/notes/system-design/indexes-and-normalization/)).

### Versioning

APIs used by mobile apps live for years (users do not update). Common approaches: version in the path (`/v1/…`, the most common and visible), in a header (`Accept: application/vnd.example.v2+json`), or date-based versions. Above all, **evolve compatibly**: add fields and endpoints freely; never remove or change the meaning of fields that clients use; deprecate with notice and monitoring of who still calls old versions.

### Other REST good practices

- Use **plural nouns** for collections and keep URLs about resources, not actions; for real actions, a sub-resource like `POST /v1/enrolments/88123/cancellation` is clearer than `POST /cancelEnrolment`.
- Support **filtering and sorting** with query parameters (`?status=active&sort=-created_at`).
- Use **ETags** for caching (`If-None-Match` → `304 Not Modified`) and for optimistic concurrency (`If-Match` → `412 Precondition Failed` if someone else changed it).
- Document with **OpenAPI** — it generates docs, client SDKs and contract tests.

### REST strengths and weaknesses

- ✔ Universal: browsers, curl, every language; easy to debug.
- ✔ HTTP caching works naturally (CDNs, browsers) for GET.
- ✔ Simple mental model; great for public APIs.
- ✘ **Over-fetching**: the client receives fields it does not need.
- ✘ **Under-fetching**: a screen needs several round trips (`/student`, `/enrolments`, `/courses/…`).
- ✘ Many endpoints to evolve as client needs change.

---

## GraphQL

**GraphQL** exposes a **typed schema** and a single endpoint. The client sends a query describing exactly the data it wants, and receives a response in the same shape.

The schema:

```graphql
type Student {
  id: ID!
  name: String!
  enrolments(status: EnrolmentStatus): [Enrolment!]!
}

type Enrolment {
  id: ID!
  progress: Int!
  course: Course!
  nextSession: Session
}

type Course {
  id: ID!
  title: String!
  educator: Educator!
}

type Query {
  me: Student!
  course(id: ID!): Course
}

type Mutation {
  markLessonComplete(lessonId: ID!): Enrolment!
}
```

One request for a whole dashboard:

```graphql
query Dashboard {
  me {
    name
    enrolments(status: ACTIVE) {
      progress
      course { title educator { name } }
      nextSession { startsAt joinUrl }
    }
  }
}
```

```json
{
  "data": {
    "me": {
      "name": "Asha",
      "enrolments": [
        {
          "progress": 62,
          "course": { "title": "System Design with AI", "educator": { "name": "Ravi" } },
          "nextSession": { "startsAt": "2026-12-15T18:30:00+05:30", "joinUrl": "https://…" }
        }
      ]
    }
  }
}
```

### How it runs: resolvers

The server has a **resolver** function for each field. GraphQL walks the query and calls resolvers — `me` → `enrolments` → for each enrolment, `course` → `educator`…

### The N+1 problem

For 20 enrolments, a naive server runs 1 query for enrolments, then 20 queries for courses, then 20 for educators. The fix is **batching** with a DataLoader: collect all course IDs requested in one tick of execution and load them with one `WHERE id IN (…)` query (and cache them for the request).

```python
from collections import defaultdict


class CourseLoader:
    """Collects course ids during one request and loads them in a single query."""
    def __init__(self, db):
        self.db = db
        self.cache: dict[int, dict] = {}

    def load_many(self, course_ids: list[int]) -> list[dict]:
        missing = [cid for cid in set(course_ids) if cid not in self.cache]
        if missing:
            rows = self.db.execute(
                "SELECT id, title, educator_id FROM courses WHERE id = ANY(%s)", (missing,)
            ).fetchall()
            for row in rows:
                self.cache[row["id"]] = row
        return [self.cache[cid] for cid in course_ids]
```

(Real GraphQL libraries — Strawberry, Graphene, Apollo, graphql-java — provide DataLoader implementations that batch automatically.)

### Protecting a GraphQL server

Because clients write their own queries, one deeply nested query can be enormously expensive. Defences:

- **Depth and complexity limits** (reject queries over a computed cost).
- **Pagination required** on list fields (`first: 20`).
- **Persisted queries**: in production, only allow pre-registered query IDs from your own apps.
- **Timeouts** and **rate limiting by query cost**, not just by request count.
- **Field-level authorisation** in resolvers — every field must check permissions.

### GraphQL strengths and weaknesses

- ✔ Clients get exactly what they need in one round trip — great for mobile and complex screens.
- ✔ Strong typing, introspection and excellent tooling; the schema is the documentation.
- ✔ Front-end teams can build new screens without new backend endpoints.
- ✔ Can unify several services behind one graph (schema federation).
- ✘ HTTP caching is harder (usually POST to one URL); caching moves to clients and persisted-query GETs.
- ✘ Server complexity: resolvers, batching, cost limits, field-level security.
- ✘ Errors often return HTTP 200 with an `errors` array, which needs different monitoring.
- ✘ File uploads and very simple APIs are more awkward than with REST.

---

## gRPC

**gRPC** is a remote procedure call framework. You define services and messages in **Protocol Buffers** (protobuf); code generators create client and server code in many languages; calls travel as compact binary frames over **HTTP/2**.

```protobuf
syntax = "proto3";

package learning.v1;

service EnrolmentService {
  rpc GetEnrolment (GetEnrolmentRequest) returns (Enrolment);
  rpc ListBatchStudents (ListBatchStudentsRequest) returns (stream Student);   // server streaming
  rpc StreamAttendance (stream AttendanceMark) returns (AttendanceSummary);    // client streaming
  rpc LiveQuiz (stream QuizAnswer) returns (stream QuizEvent);                 // bidirectional
}

message GetEnrolmentRequest {
  int64 enrolment_id = 1;
}

message Enrolment {
  int64 id = 1;
  int64 student_id = 2;
  int64 course_id = 3;
  int32 progress = 4;
  string status = 5;
}

message ListBatchStudentsRequest { int64 batch_id = 1; }
message Student { int64 id = 1; string name = 2; }
message AttendanceMark { int64 session_id = 1; int64 student_id = 2; bool present = 3; }
message AttendanceSummary { int32 marked = 1; }
message QuizAnswer { int64 question_id = 1; string answer = 2; }
message QuizEvent { string type = 1; string payload = 2; }
```

The field **numbers** (`= 1`, `= 2`) identify fields on the wire. That is how protobuf stays compatible as schemas evolve: add new fields with new numbers; never reuse or change the number or type of an existing field (mark removed ones `reserved`).

Calling it from Python after code generation:

```python
import grpc

from learning.v1 import enrolment_pb2, enrolment_pb2_grpc

channel = grpc.insecure_channel("enrolment-service:50051")     # use TLS/mTLS in production
client = enrolment_pb2_grpc.EnrolmentServiceStub(channel)

enrolment = client.GetEnrolment(
    enrolment_pb2.GetEnrolmentRequest(enrolment_id=88123),
    timeout=0.5,                                                # always set a deadline
)
print(enrolment.progress)
```

### Four call types

| Type | Shape | Example |
| --- | --- | --- |
| Unary | One request → one response | Get an enrolment |
| Server streaming | One request → stream of responses | Stream all students of a large batch |
| Client streaming | Stream of requests → one response | Upload attendance marks |
| Bidirectional streaming | Both sides stream independently | Live quiz events |

### Why it is fast

- **Binary protobuf** messages are much smaller and faster to encode/decode than JSON.
- **HTTP/2** multiplexes many concurrent calls over one TCP connection, with header compression.
- **Generated, typed clients** remove hand-written serialisation code and catch mismatches at compile time.
- **Deadlines** propagate: a call with a 500 ms deadline tells every downstream service how much time remains.

### gRPC strengths and weaknesses

- ✔ Low latency, high throughput — ideal for internal service-to-service calls.
- ✔ Strict contracts and code generation across many languages.
- ✔ Built-in streaming, deadlines and cancellation.
- ✘ Browsers cannot call gRPC directly (need gRPC-Web or a gateway translating to REST/JSON).
- ✘ Binary payloads are not human-readable; debugging needs tools (grpcurl, reflection).
- ✘ HTTP/2 needs L7-aware load balancing: with one long-lived connection, a plain L4 balancer sends all calls to one server ([load balancing](/notes/system-design/load-balancing/)).

---

## Side-by-side comparison

| | REST | GraphQL | gRPC |
| --- | --- | --- | --- |
| Model | Resources and HTTP methods | Typed graph, client-defined queries | Remote procedures |
| Transport | HTTP/1.1 or 2 | HTTP (usually POST), WebSocket for subscriptions | HTTP/2 |
| Payload | Usually JSON | JSON | Protobuf (binary) |
| Contract | OpenAPI (optional) | Schema (required) | `.proto` (required) |
| Fetching | Fixed responses; over/under-fetching | Exactly what is asked | Fixed messages |
| HTTP caching | Excellent | Harder | Not applicable |
| Streaming | Not built in (use SSE/WebSockets) | Subscriptions | Built in, four modes |
| Browser support | Native | Native | Needs gRPC-Web or a translating gateway |
| Best for | Public APIs, simple CRUD, cacheable reads | Rich client screens, many client types | Internal microservice calls, low latency, streaming |

## Choosing in practice

- **Public or partner API** → REST with OpenAPI: everyone can use it, and it caches well.
- **Web and mobile apps with complex, changing screens** → GraphQL, or REST with Backends for Frontends ([API gateway](/notes/system-design/api-gateway/)).
- **Internal service-to-service calls with high volume** → gRPC.
- **Real-time push to browsers** → WebSockets or SSE ([long polling, WebSockets and SSE](/notes/system-design/long-polling-websockets-sse/)).
- **Asynchronous work between services** → not an API style at all: use a [message broker](/notes/system-design/message-brokers/).

Many companies mix them: gRPC between services, a gateway or BFF exposing REST or GraphQL to clients. A small team with one Django or FastAPI backend should usually just use well-designed REST.

## Common mistakes

- **Verbs in REST URLs** (`/getCourses`, `/createEnrolment`) and ignoring HTTP semantics.
- **Returning 200 for errors** in REST.
- **Offset pagination on huge tables.**
- **Breaking changes without versioning** — removing or renaming fields mobile apps depend on.
- **GraphQL without DataLoader, depth limits or field-level authorisation.**
- **gRPC calls without deadlines**, and L4 load balancing for HTTP/2 traffic.
- **Reusing protobuf field numbers.**
- **Choosing GraphQL or gRPC because they are fashionable** when simple REST would do.

## Interview questions to practise

**1. What makes an API RESTful?**
Resources identified by URLs, manipulated with standard HTTP methods according to their semantics (safe, idempotent), stateless requests, meaningful status codes, representations such as JSON, and use of HTTP features like caching and conditional requests.

**2. How do you make POST /payments safe to retry?**
Require an `Idempotency-Key` header; the server stores the key with the request outcome in a unique-constrained table and returns the stored result for any repeat, so retries after timeouts never create a second payment.

**3. What is the N+1 problem in GraphQL and how is it solved?**
Resolving a list and then a related field per item triggers one query per item. It is solved by batching and caching per request with a DataLoader, which collects IDs and loads them in one query.

**4. Why is gRPC popular for internal services but rare for public APIs?**
Internally, its binary protobuf messages, HTTP/2 multiplexing, streaming, deadlines and generated typed clients give speed and strict contracts. Publicly, browsers cannot call it natively, payloads are not human-readable and REST/JSON is more universally accessible.

**5. Offset vs cursor pagination?**
Offset is simple and allows jumping to a page, but slows down for large offsets and shifts results when data changes. Cursor (keyset) pagination uses the last seen key with an index, staying fast and stable at any depth, but cannot jump to an arbitrary page.

## Key takeaways

- REST: resources + HTTP semantics; universal and cacheable; watch over- and under-fetching.
- GraphQL: one endpoint, typed schema, client-chosen fields; needs batching, cost limits and field-level security.
- gRPC: protobuf over HTTP/2; fast, typed, streaming; ideal internally, awkward for browsers.
- Evolve every API compatibly; make important writes idempotent; paginate everything.
- Choose by audience: REST for public, GraphQL or BFFs for rich clients, gRPC between services.

**Next:** how servers push data to clients in real time — [long polling, WebSockets and SSE](/notes/system-design/long-polling-websockets-sse/).
