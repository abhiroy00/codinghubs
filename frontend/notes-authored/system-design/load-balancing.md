---
title: Load Balancing
description: How a load balancer spreads traffic across many servers — algorithms, health checks, L4 vs L7, sticky sessions, global balancing, and how to avoid making the balancer a single point of failure.
---

## The idea in one sentence

**A load balancer sits in front of a group of servers and spreads incoming requests across them, so that no single server is overloaded and the failure of one server does not take the service down.**

The moment you run more than one copy of a server, you need something to decide which copy gets each request. That something is the load balancer. It is the first building block that turns "one computer" into "a system".

## A real-life picture: the bank token machine

In a busy bank branch, customers do not crowd around one counter. A token machine and a display send each customer to the next free counter. If one cashier goes on a break, the display simply stops calling that counter. If the queue gets long, the manager opens another counter, and the display starts using it too.

| Bank | System |
| --- | --- |
| Customers | Requests |
| Counters | Servers |
| Token display | Load balancer |
| Cashier on a break | Unhealthy server, removed from rotation |
| Opening a new counter | Auto-scaling adds a server |

## What a load balancer gives you

1. **Scalability.** Add servers behind it to handle more traffic — horizontal scaling.
2. **Availability.** If a server fails its health check, traffic goes to the others. Users barely notice.
3. **Zero-downtime deployments.** Take servers out of rotation one at a time, update them, and put them back (rolling deploys), or shift traffic gradually to a new version (canary and blue-green deploys).
4. **One stable address.** Clients always talk to the load balancer; servers behind it can be replaced freely.
5. **A natural place for shared jobs** — TLS termination, compression, request logging, rate limits (because a load balancer is a [reverse proxy](/notes/system-design/proxies/)).

## Where load balancers sit

A real system usually has load balancing at several levels:

```text
                  DNS / global load balancing  (which region?)
                               │
              ┌────────────────┴───────────────┐
         Mumbai region                     Singapore region
              │                                 │
     L7 load balancer                   L7 load balancer       (which server?)
       ┌──────┼──────┐                    ┌─────┼─────┐
     web-1  web-2  web-3                web-1 web-2 web-3
              │
     Internal load balancer / service mesh  (which instance of the orders service?)
              │
        orders-1  orders-2
              │
     Database proxy / read-replica balancing  (which replica?)
```

- **Global (DNS or anycast)** picks a region close to the user and healthy (see [DNS](/notes/system-design/dns/)).
- **Regional edge balancer** spreads requests over the web or API servers.
- **Internal balancing** spreads calls between microservices — often done by a service mesh or by the client library itself.
- **Database-level balancing** sends reads to replicas.

## Load-balancing algorithms

The algorithm decides *which* healthy server receives the next request.

### Static algorithms (do not look at current load)

| Algorithm | How it works | Good for | Weakness |
| --- | --- | --- | --- |
| **Round robin** | Server 1, 2, 3, 1, 2, 3, … | Identical servers, similar requests | Ignores that some requests are heavier |
| **Weighted round robin** | A server with weight 3 gets three times the requests of weight 1 | Servers of different sizes; canary releases (send 5% to the new version) | Still blind to actual load |
| **Random** | Pick any healthy server at random | Very large fleets, simple stateless balancers | Short-term unevenness |
| **IP hash** | Hash the client IP to choose a server | Keeping a client on the same server without cookies | Uneven if many users share an IP (NAT); reshuffles when servers change |

### Dynamic algorithms (look at current state)

| Algorithm | How it works | Good for |
| --- | --- | --- |
| **Least connections** | Send to the server with the fewest open connections | Long-lived connections (WebSockets, streaming), requests of very different durations |
| **Least response time** | Prefer servers responding fastest (often combined with fewest connections) | Mixed fleets where some servers are slower |
| **Power of two choices** | Pick two servers at random, send to the less loaded one | Huge fleets; nearly as good as checking every server, at a fraction of the cost |
| **Consistent hashing** | Hash a key (user ID, URL, cache key) onto a ring of servers | Routing the same key to the same server, e.g. cache nodes; only a small share of keys move when servers change (Module 4) |

**Rule of thumb:** round robin for simple, uniform, short HTTP requests; least connections for long-lived or variable requests; consistent hashing when the same key must hit the same server.

## Health checks: how the balancer knows a server is alive

A load balancer is only as good as its knowledge of which servers are healthy.

- **Passive checks:** the balancer notices real requests failing (connection refused, timeouts, 5xx responses) and stops sending traffic for a while.
- **Active checks:** every few seconds, the balancer calls each server — for example `GET /health` — and expects a `200` within a time limit.

Typical settings: check every 5–10 seconds; mark a server **unhealthy after 2–3 failures** in a row and **healthy again after 2–5 successes**. Requiring several results in a row prevents "flapping" — a server bouncing in and out of rotation.

### Liveness vs readiness — a distinction that prevents outages

- **Liveness:** "is the process running at all?" If not, restart it.
- **Readiness:** "can it serve traffic right now?" A server that is starting up, warming its cache, or has lost its database connection is alive but **not ready**.

A good `/health` (readiness) endpoint is quick and checks only what the server *needs* to serve requests. A dangerous mistake is making every server's health check depend on a shared database: if the database has a brief hiccup, **every** server fails its check at once, the load balancer removes them all, and a small database blip becomes a total outage. Many teams therefore keep the load-balancer check shallow and handle dependency failures inside the app (with timeouts and circuit breakers, Module 7).

### Connection draining

When a server is removed — because it failed or because you are deploying — the balancer should stop sending **new** requests but let **in-flight** requests finish (for, say, 30 seconds). This is called **connection draining** or **deregistration delay**. Without it, every deployment drops some users' requests.

## Layer 4 vs layer 7 load balancing

Covered in the [OSI model](/notes/system-design/osi-model/) note; here is the summary that matters for design:

| | L4 (transport) | L7 (application) |
| --- | --- | --- |
| Decides using | IP addresses and ports | URL path, host, headers, cookies, method |
| TLS | Usually passed through | Usually terminated |
| Features | Fast, simple, any TCP/UDP protocol, very high throughput | Path/host routing, header rewriting, retries, auth checks, rich metrics |
| Examples | AWS NLB, HAProxy (TCP mode), Linux IPVS | AWS ALB, Nginx, Envoy, HAProxy (HTTP mode), Traefik |

A common combination: an L4 balancer (or anycast) at the very edge spreads traffic across a fleet of L7 proxies, which do the smart routing.

## Sticky sessions — and why to avoid them

**Sticky sessions** (session affinity) make the balancer send all requests from the same user to the same server, usually via a cookie. They exist because some applications keep user session data in the server's memory.

Problems:

- **Uneven load** — a few heavy users can pin one server.
- **Lost sessions** — if that server dies, its users are logged out or lose their carts.
- **Harder scaling and deploys** — you cannot remove a server without disturbing its users.

The better design is **stateless servers**: keep sessions in a shared store (Redis, the database) or in signed tokens (such as JWTs) held by the client. Then any server can handle any request, and the balancer can use the best algorithm freely. Use sticky sessions only when you truly cannot avoid server-side state (some WebSocket and legacy applications), and plan for what happens when the pinned server disappears.

## Global server load balancing (GSLB)

To serve users worldwide and survive the loss of a whole region:

- **DNS-based:** the DNS answer depends on the user's location, measured latency or region health.
- **Anycast:** one IP address announced from many locations; network routing picks the nearest.
- **Active–active:** all regions serve traffic all the time. Best latency and resilience, but data must be replicated between regions — a hard consistency problem (Module 4).
- **Active–passive:** one region serves; another stands by and takes over on failure. Simpler data story, but failover takes time and the standby capacity sits idle.

## Making the load balancer itself highly available

A single load balancer would be a single point of failure — the exact thing load balancing is supposed to remove.

- **Managed cloud load balancers** (AWS ALB/NLB, Google Cloud Load Balancing, Azure Load Balancer) are already distributed across many machines and availability zones. This is why most teams use them.
- **Self-managed pairs:** two HAProxy or Nginx machines share a **virtual IP**. A tool like keepalived (using the VRRP protocol) moves the virtual IP to the standby within seconds if the active one fails (active–passive), or both serve traffic behind DNS or ECMP routing (active–active).
- **Several balancers behind DNS or anycast** for the largest systems.

## Auto-scaling works hand in hand with load balancing

An **auto-scaling group** adds servers when a metric crosses a threshold (for example average CPU above 60%, or requests per server above a target) and removes them when load falls. New servers register with the load balancer, pass their health checks, and start receiving traffic automatically.

Things to get right:

- **Scale on the right signal.** CPU is easy but not always meaningful; request rate, queue length or response time often track real load better.
- **Warm-up time.** A new server may take minutes to boot, load code and warm caches. Scale early, keep some headroom, and use "slow start" so a new server receives traffic gradually.
- **Minimum size.** Keep at least two servers, in different availability zones, even at night.

## A worked sizing example

Your API must handle **6,000 requests per second** at peak. Load testing shows one server comfortably handles **400 requests per second** at 60% CPU.

1. Servers needed at peak: 6,000 ÷ 400 = **15 servers**.
2. Tolerate the loss of one availability zone out of three: the remaining two zones must carry everything, so each zone needs 15 ÷ 2 ≈ 8 servers — **24 servers in total**, 8 per zone.
3. Add headroom for growth and deploys (rolling deploys take a few servers out at a time): about **26–28 servers**, with auto-scaling between, say, 12 at night and 30 at peak.

This kind of arithmetic — capacity per server, peak load, failure-domain headroom — is exactly what interviewers want to see behind a load-balancer box.

## A minimal HAProxy example

```text
frontend web
    bind *:80
    default_backend app

backend app
    balance leastconn
    option httpchk GET /health
    http-check expect status 200
    server app1 10.0.2.11:8000 check inter 5s fall 3 rise 2
    server app2 10.0.2.12:8000 check inter 5s fall 3 rise 2
    server app3 10.0.2.13:8000 check inter 5s fall 3 rise 2
```

This balances by least connections, checks `/health` every 5 seconds, removes a server after 3 failures and restores it after 2 successes. The [Module 2 lab](/notes/system-design/lab-load-balancer-and-redis-cache/) builds a similar setup with Nginx and measures it.

## Common mistakes

- **One load balancer, no redundancy.**
- **Deep health checks** that make every server fail together when one shared dependency hiccups.
- **No connection draining**, so every deployment drops requests.
- **Sticky sessions as a crutch** for servers that should have been stateless.
- **Round robin with long-lived connections**, ending up with very uneven load; use least connections.
- **Timeouts that do not line up** — balancer timeout shorter than the app's work, causing errors for requests that would have succeeded, or retries that double the load during an incident.
- **Retrying non-idempotent requests** (like "place order") at the balancer, which can perform them twice (see idempotency in Module 7).

## Interview questions to practise

**1. Which load-balancing algorithm would you choose for a WebSocket chat service, and why?**
Least connections. WebSocket connections are long-lived, so round robin spreads *new* connections evenly but quickly leads to very uneven *open* connections per server. Least connections keeps the actual load balanced. Also enable connection draining for deploys.

**2. How does a load balancer know a server is down, and what happens next?**
Through active health checks (periodic calls to a health endpoint) and passive checks (watching real request failures). After a configured number of consecutive failures, the server is marked unhealthy and receives no new requests until it passes several checks in a row again.

**3. Why are sticky sessions considered a smell, and what is the alternative?**
They cause uneven load, lose user state when a server dies and complicate scaling and deploys. The alternative is stateless servers with session data in a shared store like Redis or in signed client tokens, so any server can handle any request.

**4. What is the difference between an L4 and an L7 load balancer?**
L4 balances connections using IPs and ports only — fast and protocol-agnostic. L7 understands HTTP, so it can route by path, host or header, terminate TLS and apply per-request logic, at higher CPU cost.

**5. How do you avoid the load balancer becoming a single point of failure?**
Use a managed cloud balancer spread across zones, or run redundant balancers with a floating virtual IP (keepalived/VRRP) or several balancers behind DNS/anycast; and spread the servers behind it across availability zones.

## Key takeaways

- A load balancer spreads requests over many servers, giving scalability, availability, safe deploys and one stable entry point.
- Choose the algorithm by traffic shape: round robin for uniform short requests, least connections for long or variable ones, consistent hashing for key affinity.
- Health checks (with readiness, thresholds and connection draining) are what make failover automatic and safe.
- Prefer stateless servers over sticky sessions.
- Size the fleet with arithmetic — peak load ÷ per-server capacity, plus headroom for a failed zone — and make the balancer itself redundant.

**Next:** load balancing spreads work over servers; [clustering](/notes/system-design/clustering/) makes a group of servers act as one, including for stateful systems like databases.
