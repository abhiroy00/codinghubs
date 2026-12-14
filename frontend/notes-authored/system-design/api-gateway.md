---
title: API Gateway
description: The single entry point in front of your services — routing, authentication, rate limiting, request shaping, aggregation and observability; API gateway vs load balancer vs reverse proxy vs service mesh; backends for frontends; high availability; and how to keep business logic out of the gateway.
---

## The idea in one sentence

**An API gateway is a server that sits in front of all your backend services and acts as the single front door for clients — it receives every API request, applies common rules such as authentication and rate limiting, and routes the request to the right service.**

With one monolith, the app itself is the front door. Once there are several services ([monoliths and microservices](/notes/system-design/monoliths-and-microservices/)), clients should not have to know about each of them — the gateway hides that complexity.

## A real-life picture: the reception desk of a big hospital

You do not wander through a hospital looking for the right doctor. At **reception**:

- your identity and appointment are checked (**authentication**),
- you are told which department and room to go to (**routing**),
- crowd control limits how many people go in at once (**rate limiting**),
- visits are logged (**observability**),
- and if a department is closed, reception tells you immediately instead of letting you walk there (**failing fast**).

Reception does not treat patients — the departments do. Likewise, the gateway must not contain business logic; it handles the **cross-cutting** work every request needs.

## Without and with a gateway

```text
 Without:                                     With:
 Mobile app ──► accounts.internal:8001        Mobile app ─┐
            ──► courses.internal:8002         Web app ────┼──► API gateway ──► /accounts/* → accounts service
            ──► payments.internal:8003        Partner ────┘   (api.example.com)  /courses/*  → course service
            ──► live.internal:8004                                               /payments/* → payment service
 (every client knows every service; each                                         /live/*     → live-class service
  service re-implements auth, limits, CORS)
```

Problems the gateway removes:

- Clients coupled to internal service addresses and boundaries (splitting a service breaks the mobile app).
- Authentication, CORS, TLS and rate limiting implemented differently in every service.
- Internal services exposed directly to the internet.
- Mobile apps making many round trips over slow networks.

## What an API gateway does

| Responsibility | What it means | Example |
| --- | --- | --- |
| **Routing** | Map path, host, method or header to a backend service | `/v1/courses/*` → course service |
| **TLS termination** | Handle HTTPS at the edge | Certificates for `api.codinghubs.in` |
| **Authentication** | Verify tokens (JWT signature, expiry, audience) or API keys | Reject requests without a valid token with 401 |
| **Coarse authorisation** | Check scopes or roles for a route | `/admin/*` needs the `staff` role |
| **Rate limiting and quotas** | Limit requests per user, key or IP | 100 requests/minute per student, 10/minute on login |
| **Request validation** | Reject malformed requests early | Body larger than 1 MB, missing required header |
| **Transformation** | Change headers, paths or protocol | Add `X-User-Id`; REST in, gRPC to the backend |
| **Aggregation** | Combine several backend calls into one response | Mobile home screen: profile + courses + next class |
| **Caching** | Cache responses of safe GET endpoints | Public course catalogue for 60 s |
| **Resilience** | Timeouts, retries for safe requests, circuit breaking | Fail fast when the payment service is down |
| **Observability** | Access logs, metrics per route, trace IDs | Generate `traceparent` and pass it on |
| **Versioning and canaries** | Route by version or a percentage of traffic | 5% of traffic to course service v2 |
| **CORS, compression, security headers** | Common HTTP hygiene | Allow `https://codinghubs.in` origin |

A typical request path:

```text
 Request ──► TLS ──► authenticate ──► rate limit ──► route match ──► transform ──► backend
                        │ 401             │ 429            │ 404
 Response ◄── add headers, log, metrics ◄──────────────────────────────────── backend response
```

## Gateway vs load balancer vs reverse proxy vs service mesh

These overlap and are often confused:

| Component | Main job | Layer | Typical position |
| --- | --- | --- | --- |
| **Load balancer** | Spread traffic across identical instances of one service; health checks | L4 or L7 | In front of each service's instances ([load balancing](/notes/system-design/load-balancing/)) |
| **Reverse proxy** | Forward requests to backends; TLS, caching, compression | L7 | Edge of a web app ([proxies](/notes/system-design/proxies/)) |
| **API gateway** | A reverse proxy specialised for APIs: auth, rate limits, routing to many services, API management | L7 | Edge, in front of all services (north–south traffic) |
| **Service mesh** | Service-to-service traffic: mTLS, retries, timeouts, telemetry, via sidecars or node proxies | L4/L7 | Between internal services (east–west traffic) |

In practice: Nginx is a reverse proxy that can act as a simple gateway; Kong and Apache APISIX are gateways built on Nginx/OpenResty; Envoy powers many gateways and meshes. A real system may use all of them: a cloud load balancer → API gateway → services, with a mesh between services.

## Popular gateways

| Gateway | Type | Notes |
| --- | --- | --- |
| **Nginx / OpenResty** | Self-hosted reverse proxy | Simple routing, limits and auth via modules; very widely used |
| **Kong** | Self-hosted or managed | Plugins for auth, rate limiting, logging; open-source core |
| **Apache APISIX** | Self-hosted | Dynamic configuration, many plugins |
| **Envoy-based** (Envoy Gateway, Emissary, Gloo) | Self-hosted, Kubernetes-native | Powerful, works with the Kubernetes Gateway API |
| **Traefik** | Self-hosted | Automatic configuration from Docker/Kubernetes labels |
| **AWS API Gateway, Azure API Management, Google API Gateway / Apigee** | Managed | No servers to run; pay per request; integrated with cloud auth and serverless |

## Authentication at the gateway

A common design: the gateway **validates** the access token once, then passes trusted identity to services.

```text
 Client ── Authorization: Bearer eyJhbGc… ──► Gateway
                                               │ verify JWT signature with the identity provider's public keys (JWKS)
                                               │ check expiry, issuer, audience
                                               ▼
                                   Course service ◄── X-User-Id: 5012, X-User-Roles: student
```

Important rules:

- **Services still enforce object-level authorisation.** The gateway can check "is this a logged-in student?"; only the course service can check "is *this* student enrolled in *this* batch?". Never rely on the gateway alone.
- **Strip identity headers from incoming client requests**, so a client cannot send its own `X-User-Id: 1`.
- **Do not let internal services be reached around the gateway** — put them on a private network, or use mTLS between gateway and services (Module 8), or have services verify the token themselves too ("zero trust").

## Rate limiting at the gateway

The gateway is the natural place to protect everything behind it:

- **Per identity**: per user ID or API key (fair use), per IP for unauthenticated endpoints.
- **Per route**: stricter on login, OTP and password reset (brute-force protection); looser on reading the catalogue.
- **Global**: protect a fragile backend.
- Return **`429 Too Many Requests`** with a `Retry-After` header.
- With several gateway instances, counters must be **shared** (usually in Redis), or each instance gets a share of the limit.

Algorithms (token bucket, sliding window) are covered in Module 7.

## Aggregation and Backends for Frontends (BFF)

A mobile home screen needs the profile, enrolled courses, the next live class and unread notifications. Four calls over a slow 4G connection is slow. Options:

1. **Gateway aggregation**: the gateway calls the four services in parallel and merges the responses.
2. **Backend for Frontend (BFF)**: a small, separate backend **per client type** — a mobile BFF and a web BFF — owned by the client team, which shapes data exactly for that client.

```text
 Android / iOS ──► Mobile BFF ──┐
                                 ├──► accounts, courses, live classes, notifications
 Web app ────────► Web BFF ─────┘
 Partners ───────► Public API gateway (stable, versioned, rate-limited)
```

BFFs keep client-specific logic out of the shared gateway and out of core services. GraphQL is another answer to the same problem ([REST, GraphQL and gRPC](/notes/system-design/rest-graphql-grpc/)).

## Keep the gateway thin

The gateway is shared by every team. If business rules creep in ("if the course is in the Diwali sale, change the price"), it becomes a bottleneck that every team must change and a single place where bugs break everything — the same trap as the [enterprise service bus](/notes/system-design/enterprise-service-bus/).

**Belongs in the gateway**: routing, TLS, authentication, coarse authorisation, rate limits, request size limits, CORS, logging, tracing, caching of public responses.

**Belongs in services or BFFs**: business rules, pricing, eligibility, object-level permissions, complex orchestration.

## Availability and performance

Every request passes through the gateway, so:

- **Run several instances** behind a load balancer, across availability zones. The gateway is stateless; shared state (rate limit counters) lives in Redis.
- **Keep it fast**: added latency should be around a millisecond or two. Avoid calling slow services (like the identity provider) on every request — verify JWTs locally with cached public keys.
- **Set timeouts per route** so one slow backend does not exhaust the gateway's connections.
- **Plan for its own dependencies failing**: if Redis (rate limits) is down, do you allow traffic or block it? Decide explicitly ("fail open" for rate limits is common; "fail closed" for authentication).
- **Configuration is code**: version, review and roll out gateway configuration like application code; a bad route change can take down everything.

## A small configuration example (Nginx as a gateway)

```nginx
limit_req_zone $binary_remote_addr zone=login:10m rate=10r/m;   # 10 login attempts per minute per IP
limit_req_zone $http_authorization zone=api:20m rate=20r/s;     # simplified: per token

upstream accounts { server accounts-1:8000; server accounts-2:8000; }
upstream courses  { server courses-1:8000;  server courses-2:8000; }

server {
    listen 443 ssl http2;
    server_name api.example.com;
    client_max_body_size 1m;

    location = /v1/auth/login {
        limit_req zone=login burst=5 nodelay;
        proxy_pass http://accounts;
    }

    location /v1/courses/ {
        limit_req zone=api burst=40;
        proxy_set_header X-Request-Id $request_id;
        proxy_read_timeout 5s;
        proxy_pass http://courses;
    }
}
```

Dedicated gateways add JWT validation, distributed rate limiting and a management API on top of this.

## Common mistakes

- **Business logic in the gateway**, turning it into a shared monolith.
- **Relying only on gateway authorisation** — services must still check object-level access.
- **Trusting client-supplied identity headers.**
- **Services reachable directly from the internet**, bypassing the gateway.
- **A single gateway instance** — a single point of failure for everything.
- **No per-route timeouts**, letting one slow service exhaust gateway capacity.
- **Retrying non-idempotent requests** (POST /payments) at the gateway, causing duplicates.
- **One giant aggregation endpoint** maintained by a central team for every client — use BFFs.

## Interview questions to practise

**1. What is an API gateway, and why use one with microservices?**
A single entry point for clients that routes requests to services and applies cross-cutting concerns — TLS, authentication, rate limiting, validation, logging and tracing. It hides internal service structure from clients, avoids duplicating these concerns in every service, and keeps services off the public internet.

**2. API gateway vs load balancer?**
A load balancer distributes traffic across instances of the same service with health checks. A gateway is an API-aware layer that routes to many different services and adds authentication, rate limiting, transformation and API management. Systems commonly use both.

**3. Should authorisation happen in the gateway or in services?**
Both, at different levels: the gateway verifies identity and coarse permissions (authenticated, role or scope); services enforce fine-grained, object-level rules (this student may access this batch), because only they have the data. Services must not trust unauthenticated identity headers.

**4. What is the Backend for Frontend pattern?**
A separate backend per client type (mobile, web) that aggregates and shapes data from services specifically for that client, owned by the client team — reducing round trips and keeping client-specific logic out of shared services and the gateway.

**5. How do you stop the gateway from being a single point of failure or a bottleneck?**
Run it stateless with multiple instances behind a load balancer across zones, keep shared state like rate-limit counters in a replicated store, validate tokens locally, set per-route timeouts and circuit breakers, keep it free of business logic, and manage its configuration with review and gradual rollout.

## Key takeaways

- The API gateway is the front door: routing, TLS, authentication, rate limits, validation, observability.
- It differs from load balancers (instances of one service) and service meshes (internal traffic).
- Services still enforce object-level authorisation; never trust client-supplied identity headers.
- Use aggregation or Backends for Frontends to reduce client round trips.
- Keep the gateway thin, redundant, fast and configured as code.

**Next:** the protocols clients and services speak through the gateway — [REST, GraphQL and gRPC](/notes/system-design/rest-graphql-grpc/).
