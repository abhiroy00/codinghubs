---
title: "Case Study: Design a Ride-Hailing Service"
description: An interview-style design of a ride-hailing platform like Uber or Ola — requirements and estimates, ingesting millions of driver location updates, geospatial indexing, matching riders with drivers without double booking, the trip state machine, ETAs and pricing, real-time tracking, payments, surge pricing and regional failure handling.
---

## The problem

Design a ride-hailing service: riders request a ride from where they are to a destination, nearby drivers receive the request, one accepts, both see each other live on a map, the trip happens, and the rider pays. The same building blocks appear in food and grocery delivery and in any field-service dispatch system.

This is the most "complete" classic interview problem: it combines **high-frequency location writes**, **geospatial search** ([geohashing and quadtrees](/notes/system-design/geohashing-and-quadtrees/)), **real-time communication**, **consistency for matching and payments**, and **regional scale**. It is also the theme of this course's capstone project. Use the [interview framework](/notes/system-design/interview-framework/).

## Step 1 — Requirements

### Functional

1. Riders see nearby available drivers and an estimated fare and arrival time.
2. Riders request a ride; the system matches them with a nearby driver who accepts.
3. Rider and driver see each other's live location during pickup and the trip.
4. Trip lifecycle: requested → accepted → driver arrived → in progress → completed (or cancelled).
5. Payment at the end (card, UPI, wallet or cash); ratings for both sides.

Out of scope: driver onboarding and documents, shared/pool rides, scheduled rides (mention briefly).

### Non-functional

- **Low latency** for matching (a driver found within seconds) and for live tracking (location updates every few seconds).
- **No double booking**: a driver must never be assigned two trips at once; a trip must never get two drivers.
- **High availability**, especially in peak hours; degraded modes rather than outages.
- **Strong consistency for trip state and payments**; eventual consistency for maps and analytics.
- **Scale**: operate in many cities; peak load in big cities during rush hour and rain.

## Step 2 — Estimation

| Quantity | Estimate |
| --- | --- |
| Active drivers at peak | 1 M across all cities |
| Driver location update | Every 4 seconds while online → 1 M / 4 = **250,000 updates/s** |
| Update size | ~100 bytes → ~25 MB/s of location data |
| Ride requests | 20 M trips/day → ~230/s average, **~2,000/s at peak** |
| Rider "nearby drivers" map refreshes | Several per second per active rider screen → tens of thousands of geo queries/s |
| Trip records | 20 M/day × 2 KB ≈ 40 GB/day |
| Location history (for trip routes, disputes, ML) | 250 k/s × 100 B × 86,400 s ≈ 2 TB/day raw → compressed, tiered storage |

**What the numbers tell us**: location updates are the dominant write load and must **not** go to a relational database row by row; live locations belong **in memory**, partitioned by geography; trips and payments are low volume but need **transactions**; location history is a big-data stream.

## Step 3 — API

```text
Driver app (WebSocket or frequent HTTP):
  PUT  /v1/drivers/me/location    {lat, lon, heading, speed, timestamp}       every 4 s while online
  PUT  /v1/drivers/me/status      {status: "online" | "offline"}
  POST /v1/offers/{offer_id}/accept | /decline

Rider app:
  GET  /v1/estimates?pickup=…&drop=…            → {fare_range, eta_minutes, vehicle_types}
  POST /v1/trips      {pickup, drop, vehicle_type, payment_method}   Idempotency-Key: …
  GET  /v1/trips/{id}                            → state, driver, live location
  POST /v1/trips/{id}/cancel

Both: a WebSocket channel per trip for live updates (location, state changes, chat).
```

## Step 4 — High-level design

```text
 Driver apps ══(location every 4 s)══► Location gateway ──► Location service ──► Live index (Redis GEO / in-memory
        ▲                                                         │                cells, sharded by city/cell)
        │ offers, trip updates                                    └──► Kafka "locations" ──► history store,
        │                                                                                    ETA & demand models
 ┌──────┴──────────────── Realtime gateway (WebSockets) ─────────────────────┐
 │                                                                           │
 Rider apps ─► API gateway ─► Trip service ──► Trips DB (PostgreSQL, sharded by city)
                    │              │  state machine, transactions
                    │              ├──► Matching / dispatch service ──► Live index (nearby drivers)
                    │              │                                └─► ETA service (routing engine)
                    │              ├──► Pricing service (fares, surge)
                    │              └──► Kafka "trip-events" ──► payments, notifications, receipts, analytics
                    └─► Payment service ─► payment gateway (UPI / cards)
```

The system is usually **partitioned by city or region**: a trip in Pune never needs drivers in Delhi, so each city (or group of cities) can have its own shards of the live index, trip database and matching service — limiting the blast radius of failures and keeping data close to users.

## Step 5 — Deep dives

### Deep dive 1: ingesting driver locations

- Driver apps send location updates over a persistent connection (WebSocket or MQTT handles flaky mobile networks well) to stateless **location gateways**.
- The **location service** updates the driver's position in the **live index** and publishes the update to **Kafka** (partitioned by driver ID) for history, ETA models and the rider's live map.
- Each live entry has a **TTL**: if a driver's app stops sending updates (phone died, tunnel), they disappear from matching after ~30 seconds.
- **Do not** write every update to the trips database. Only trip-relevant summaries (pickup point, route) are persisted with the trip.

### Deep dive 2: finding nearby drivers

Options for the live index:

- **Redis GEO** per city: `GEOADD drivers:pune:available lon lat driver_id` and `GEOSEARCH … BYRADIUS 2 km`. Simple; Redis handles very high write rates in memory. Separate sets per **state and vehicle type** (available autos, available cars) make filtering cheap.
- **Cell-based in-memory index** (H3 hexagons or S2 cells): `cell_id → set of driver IDs`, sharded across location servers by cell. A query looks at the rider's cell and the surrounding ring(s) of cells.

Search pattern: query a small radius; if too few drivers, expand (1 km → 3 km → 5 km). Straight-line distance is only a filter — final ranking uses **road ETA** from a routing engine (OSRM, Valhalla, GraphHopper, or a maps provider), because a driver 500 m away across a river or on a one-way flyover may be 15 minutes away.

**Hot cells**: airports, railway stations and malls at peak time concentrate drivers and riders. Use finer cells there and spread hot cells across shards.

### Deep dive 3: matching without double booking

This is where **consistency** matters most.

```text
 1. Rider requests → trip created in state REQUESTED (idempotency key prevents duplicate trips)
 2. Matching service finds candidates: available drivers nearby, ranked by ETA, rating, acceptance rate
 3. Offer the trip to the best candidate (or a small batch) with a 10–15 s timeout
 4. Driver accepts → ATOMICALLY: driver available→assigned AND trip REQUESTED→ACCEPTED
 5. No accept / decline / timeout → offer to the next candidate; give up after N tries ("no drivers available")
```

The atomic step prevents races (two riders' requests offered to the same driver, or one driver tapping accept on a stale offer). Options:

- **Database transaction with conditional updates** in the trips database:

```sql
BEGIN;
UPDATE drivers SET status = 'on_trip', current_trip_id = :trip_id
 WHERE id = :driver_id AND status = 'available';          -- 0 rows → driver already taken
UPDATE trips SET status = 'accepted', driver_id = :driver_id, accepted_at = now()
 WHERE id = :trip_id AND status = 'requested';            -- 0 rows → trip already taken or cancelled
-- if either update affected 0 rows: ROLLBACK and tell the driver "trip no longer available"
COMMIT;
```

- Or a **short-lived lock / lease** on the driver in Redis (`SET driver:42:lock trip-9 NX PX 15000`) while an offer is outstanding, so the driver is never offered two trips at once, followed by the transactional state change on accept.

Also remove the driver from the "available" index immediately on assignment so they stop appearing in searches ([transactions](/notes/system-design/transactions/)).

**Smarter dispatch**: instead of greedily giving each rider the nearest driver, batch requests for a second or two and solve a small **assignment problem** (minimising total pickup time across all riders) — better for the whole city during peaks.

### Deep dive 4: the trip state machine

```text
 REQUESTED ──accept──► ACCEPTED ──arrive──► DRIVER_ARRIVED ──start (OTP)──► IN_PROGRESS ──end──► COMPLETED ──► PAID
     │                    │                       │
     └──cancel────────────┴──────cancel───────────┴──► CANCELLED (fees per policy)
     └──no driver──► EXPIRED
```

- Store the trip in a relational database with **guarded transitions** (`UPDATE … WHERE status = 'accepted'`) so out-of-order or duplicate events cannot corrupt state.
- Record every transition as an **event** (who, when, where) — useful for disputes, support and analytics, and published to Kafka via an **outbox** ([event-driven architecture](/notes/system-design/event-driven-architecture/)).
- A start-of-trip **OTP** that the rider tells the driver confirms the right rider got in.

### Deep dive 5: live tracking during the trip

- The driver's location updates flow from Kafka (or directly from the location service) to the **realtime gateway**, which pushes them to the rider's WebSocket for that trip ([long polling, WebSockets and SSE](/notes/system-design/long-polling-websockets-sse/)).
- Send updates every 2–4 seconds; the app **interpolates** movement smoothly between points and snaps it to roads.
- Share-trip links for family members use the same channel with read-only tokens.

### Deep dive 6: ETAs and pricing

- **ETA service**: a routing engine over the road graph, with live and historical traffic speeds per road segment; machine-learning corrections improve accuracy (pickup delays, building entrances).
- **Fare** = base fare + per-km + per-minute + tolls + taxes, multiplied by **surge** where applicable. The upfront fare shown before booking is stored with the trip so the rider pays what was quoted (within rules).
- **Surge pricing**: compute supply (available drivers) and demand (requests, app opens) per hexagonal cell every minute from the location and request streams; where demand exceeds supply, raise the multiplier to bring drivers in and smooth demand. Cap surges and apply local regulations.

### Deep dive 7: payments

- When the trip completes, the trip service emits `TripCompleted`; the **payment service** charges the rider's method using an **idempotency key** derived from the trip ID, so retries never double-charge ([idempotency](/notes/system-design/idempotency/)).
- Payment gateway webhooks update the payment status; a **reconciliation** job compares records with the gateway's settlement reports.
- Driver earnings are recorded in a **ledger** (append-only entries), and payouts happen in batches — a natural fit for event sourcing ([event sourcing](/notes/system-design/event-sourcing/)).
- Payment failures do not block the trip from completing; the amount becomes an outstanding balance collected on the next ride.

## Step 6 — Failures, scale and safety

| Problem | Mitigation |
| --- | --- |
| Driver's phone loses connectivity | Location TTL removes them from matching; the trip continues; updates resume on reconnect |
| Live index node fails | Drivers re-send locations every 4 s, so the index rebuilds itself within seconds; replicas for faster recovery |
| Matching service crashes mid-offer | Offers have timeouts; trip state in the database is the source of truth; matching resumes from REQUESTED trips |
| Payment gateway down | Trip completes; payment retried later with the same idempotency key; circuit breaker and fallback methods ([circuit breaker](/notes/system-design/circuit-breaker/)) |
| City-level spike (rain, concert ending) | Per-city shards and autoscaling; surge pricing; request queueing with honest "high demand" messages |
| Region failure | Cities fail over to another region; trips in progress keep working from the apps' cached state where possible |

Also discuss **safety and fraud**: SOS buttons sharing live location, route-deviation alerts, verified drivers, GPS spoofing detection, and fake-account prevention.

SLIs: time to match (p50/p95), match success rate, location update freshness, trip state API error rate, payment success rate.

## Interview questions to practise

**1. How do you handle 250,000 driver location updates per second?**
Accept them through stateless gateways over persistent connections, keep only the latest position in an in-memory geospatial index partitioned by city or cell with TTLs, and stream updates to Kafka for history and models — never as individual rows in the transactional database.

**2. How do you find the best nearby driver?**
Query the live index for available drivers of the right vehicle type within a small radius (expanding if needed), compute road ETAs with a routing engine, rank by ETA and quality signals, and offer the trip to the best candidates with timeouts.

**3. How do you prevent a driver from being assigned two trips?**
Hold a short lease on the driver while an offer is outstanding, and on acceptance perform a single transaction with conditional updates — driver `available → on_trip` and trip `requested → accepted` — rolling back if either condition fails; then remove the driver from the available index.

**4. How would you implement surge pricing?**
Continuously aggregate supply and demand per hexagonal cell from the location and request streams, compute a multiplier where demand exceeds supply (with caps, smoothing and regulatory limits), show it in the upfront fare, and store the quoted fare with the trip.

**5. Why partition the system by city?**
Trips are local, so partitioning live indexes, matching and trip data by city keeps queries small, data close to users, and failures contained, and lets each city scale for its own peaks.

## Key takeaways

- Live locations are a high-rate stream: keep the latest in memory, stream the rest.
- Geospatial indexes find candidates; road ETAs rank them.
- Matching needs atomic state changes to prevent double booking.
- Model trips as a guarded state machine with events; charge payments idempotently and reconcile.
- Partition by city for scale and blast-radius control; plan for spikes with surge pricing and degraded modes.

**Next:** practise these designs under interview conditions in the [Module 9 lab](/notes/system-design/lab-mock-interviews/).
