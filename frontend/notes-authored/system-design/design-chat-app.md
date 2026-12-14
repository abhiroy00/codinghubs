---
title: "Case Study: Design a Chat Application"
description: An interview-style design of a messaging app with one-to-one and group chats — requirements and estimates, WebSocket gateways and connection routing, message flow with IDs and acknowledgements, ordering per conversation, storage in a wide-column store, offline delivery and push, group fan-out, presence, read receipts, media, end-to-end encryption and failure handling.
---

## The problem

Design a messaging application in the spirit of WhatsApp or Telegram: people send text messages to each other and to groups, see when friends are online, and see when their messages are delivered and read. A learning platform would use the same design for batch group chats and student–mentor messaging.

The hard parts: **millions of long-lived connections**, **low-latency delivery**, **never losing or duplicating messages**, **ordering**, **offline users** and **group fan-out**. Apply the [interview framework](/notes/system-design/interview-framework/).

## Step 1 — Requirements

### Functional

1. One-to-one chats.
2. Group chats (up to 500 members).
3. Message delivery states: **sent** (server received), **delivered** (recipient's device received), **read**.
4. Online status and "last seen".
5. Chat history synced across a user's devices (phone and web).
6. Images and files (by reference).

Out of scope: voice/video calls, stories, payments; end-to-end encryption discussed briefly.

### Non-functional

- **Low latency**: a message reaches an online recipient in well under a second (target p99 < 500 ms within a region).
- **Reliability**: no message is ever lost once the sender sees "sent"; no duplicates shown.
- **Ordering**: messages within a conversation appear in the same order for everyone.
- **High availability** for sending and receiving.
- **Scale**: assume 100 million daily active users.

## Step 2 — Estimation

| Quantity | Estimate |
| --- | --- |
| Daily active users | 100 M |
| Messages per user per day | 40 → **4 billion messages/day** |
| Average message rate | 4 × 10⁹ / 10⁵ s ≈ **40,000 messages/s**; peak ~**200,000/s** (festivals, New Year) |
| Concurrent connections | Perhaps 30% online at peak → **30 M open connections** |
| Connections per gateway server | ~50,000–100,000 → **300–600 gateway servers** |
| Message size | ~200 bytes with metadata |
| Storage | 4 × 10⁹ × 200 B ≈ **800 GB/day** → ~300 TB/year (before replication) |

**What the numbers tell us**: the connection layer is a large, **stateful** fleet; the write rate needs a database built for heavy, append-style writes partitioned by conversation; storage is in the hundreds of terabytes, so retention and tiering matter; and group fan-out multiplies deliveries.

## Step 3 — API and protocol

Clients keep a **WebSocket** connection open while the app is in the foreground ([long polling, WebSockets and SSE](/notes/system-design/long-polling-websockets-sse/)). Messages over the socket:

```json
{"type": "send", "client_msg_id": "c-7f3a-91", "conversation_id": "conv-204", "body": "Is the class at 7 pm?"}
{"type": "ack", "client_msg_id": "c-7f3a-91", "message_id": "1840391827364103", "seq": 5821}
{"type": "message", "conversation_id": "conv-204", "message_id": "1840391827364103", "seq": 5821,
 "sender": "u-5012", "body": "Is the class at 7 pm?", "sent_at": "2026-12-14T18:02:11Z"}
{"type": "delivered", "conversation_id": "conv-204", "up_to_seq": 5821}
{"type": "read", "conversation_id": "conv-204", "up_to_seq": 5821}
{"type": "sync", "conversation_id": "conv-204", "after_seq": 5790}
```

REST endpoints for everything that is not real-time: create group, add members, fetch older history (`GET /conversations/{id}/messages?before_seq=…&limit=50`), upload media.

## Step 4 — Data model

```text
messages            (wide-column store, partition key = conversation_id, clustering key = seq)
  conversation_id | seq | message_id | sender_id | body | type | media_ref | sent_at

conversations       conversation_id | type (direct/group) | created_at | last_seq
members             conversation_id | user_id | role | joined_at | last_read_seq | last_delivered_seq
user_conversations  user_id | conversation_id | last_activity_at     (the inbox list, sorted by activity)
devices             user_id | device_id | push_token | last_sync_seq per conversation
```

Why a **wide-column store** (Cassandra, ScyllaDB, HBase — or DynamoDB) for messages: enormous write throughput, data naturally partitioned by `conversation_id`, rows sorted by `seq` inside a partition so "latest 50 messages" and "messages after seq 5790" are single sequential reads ([NoSQL databases](/notes/system-design/nosql-databases/)). Very large or long-lived conversations can be bucketed (`conversation_id + month`) to keep partitions bounded. Metadata (users, groups, membership) fits well in a relational database.

## Step 5 — High-level design

```text
            ┌──────────── WebSocket gateways (stateful, 100k connections each) ───────────┐
 Phone A ═══╡ gateway-17                                   gateway-42 ╞═══ Phone B
            └──────┬──────────────────────────────────────────────┬────────────────────┘
                   │ send                                         ▲ deliver
                   ▼                                              │
             Chat service (stateless) ──► Messages DB (Cassandra) │
                   │  assigns seq, stores, then routes            │
                   ├──► Session registry (Redis): user → gateway(s) ─┘
                   ├──► Offline? ──► Push notification service ──► APNs / FCM
                   └──► Kafka (message events) ──► fan-out workers (groups), search indexing, analytics
                                     Presence service (Redis, heartbeats)
                                     Media service ──► object storage + CDN
```

### Sending a message, step by step

1. Phone A sends `{"type":"send", client_msg_id, conversation_id, body}` over its WebSocket to **gateway-17**.
2. The gateway forwards it to the **chat service**, which checks that A is a member of the conversation.
3. The chat service assigns a **message ID** (Snowflake-style, roughly time-ordered) and a **sequence number** within the conversation, and **writes the message durably** to the messages database.
4. Only **after** the write succeeds, the chat service sends A an **ack** (`sent` ✓). From now on, the message must never be lost.
5. The chat service looks up the recipient's connected devices in the **session registry** (`u-B → gateway-42`) and sends the message to gateway-42, which pushes it down B's socket.
6. B's app acknowledges receipt; the server records `last_delivered_seq` and tells A (`delivered` ✓✓).
7. When B opens the chat, the app sends `read up_to_seq`; A sees blue ticks.
8. If B has **no connected device**, the chat service triggers a **push notification**; when B's app reconnects, it **syncs** missing messages using its last known `seq`.

## Step 6 — Deep dives

### Deep dive 1: connection management at scale

- Each gateway holds tens of thousands of WebSocket connections using an asynchronous server; the OS is tuned for many open file descriptors.
- **Session registry**: when a device connects, record `user_id → {device_id: gateway_id}` in Redis with a TTL refreshed by heartbeats. Routing to a user means looking up their gateways.
- Gateways expose an internal endpoint (or subscribe to a per-gateway channel in a pub/sub system) to receive messages to push ([publish–subscribe](/notes/system-design/publish-subscribe/)).
- **Heartbeats** (every 30–60 s) detect dead connections, keep NAT and load balancer mappings alive, and drive presence.
- **Deployments and crashes** drop connections: clients reconnect with **exponential backoff and jitter** to any gateway, then **sync** from their last seq. Because every message is in the database before it is delivered, a dropped connection loses nothing.

### Deep dive 2: no loss, no duplicates

| Risk | Protection |
| --- | --- |
| Sender's request lost before the server stores it | The client keeps the message in a local outbox and resends until it gets an ack |
| Server stored it, but the ack was lost → client resends | `client_msg_id` is an **idempotency key**: the server returns the original message ID instead of storing a duplicate ([idempotency](/notes/system-design/idempotency/)) |
| Delivery to the recipient fails mid-way | The message is already stored; the recipient syncs by seq on reconnect |
| Recipient receives a message twice (retry + sync) | The client de-duplicates by `message_id` |

This is the at-least-once delivery + idempotent processing pattern: the user sees each message exactly once.

### Deep dive 3: ordering

Global ordering across all chats is unnecessary and expensive. What users need: **within one conversation, everyone sees the same order**.

- The chat service assigns a monotonically increasing **`seq` per conversation**. To avoid races between servers, route all writes for a conversation through one **owner** (partition the chat service by `conversation_id` — for example, Kafka partitions keyed by conversation, or a consistent-hash ring of chat servers), or use an atomic counter (`INCR` in Redis, or a conditional update of `last_seq` in the database).
- Clients display messages **sorted by seq**, not by device clocks (phone clocks are wrong surprisingly often).
- The sender sees their own message immediately as "sending…" (optimistic UI), then moves it to its final position when the ack with `seq` arrives.

### Deep dive 4: group chats and fan-out

A message to a 500-member group must reach 500 users' devices.

- **Store once, deliver many**: the message is written **once** to the group's partition (fan-out on read for storage). Each member's inbox entry is just a pointer/`last_seq`.
- **Delivery fan-out** happens asynchronously: a fan-out worker reads the membership list (cached), finds connected devices in the session registry, groups them by gateway, and sends **one batch per gateway**. Offline members get push notifications (possibly collapsed: "12 new messages in Batch 204").
- **Large groups and channels** (100,000 members, one-to-many broadcast): do not push to everyone instantly; let clients pull on open, and rate-limit fan-out.
- **Read receipts in groups**: store `last_read_seq` per member and show "read by 37"; do not send a separate receipt event to every member for every message.

### Deep dive 5: presence (online / last seen)

- On connect and on each heartbeat, set `presence:{user} = online` with a TTL of ~60–90 s in Redis; when it expires, the user is offline and `last_seen` is recorded.
- Presence changes are **very frequent** and only matter to people who are looking. Do not broadcast every change to all contacts. Instead, a client **subscribes** to the presence of the contacts currently on screen (the open chat, the visible list), and presence updates are throttled.
- Presence can be **eventually consistent** — a few seconds of delay is fine. Privacy settings ("hide last seen") are enforced on the server.

### Deep dive 6: multiple devices and sync

Each device tracks the last `seq` it has for each conversation. On reconnect it asks: "give me everything after seq N in these conversations" (paged). The `user_conversations` table, ordered by `last_activity_at`, tells it which conversations changed since it was last online. This makes phone + web + tablet consistent without the server pushing everything to every device all the time.

### Deep dive 7: offline users and push notifications

- Push via **APNs** (Apple) and **FCM** (Android, and as a relay) when the user has no live connection.
- Keep push payloads small and do not put message text in them if end-to-end encryption or privacy requires it ("New message from Ravi"); the app wakes up and syncs.
- **Collapse** and rate-limit notifications for busy groups; respect mute settings.

### Deep dive 8: media

The client uploads the image or file **directly to object storage** using a pre-signed URL from the media service, then sends a normal message containing the media reference (ID, size, thumbnail, hash). Recipients download through a **CDN**. The chat system never carries large binary data. Generate thumbnails asynchronously; scan uploads for malware.

### Deep dive 9: end-to-end encryption (brief)

With end-to-end encryption (the Signal protocol used by WhatsApp), messages are encrypted on the sender's device with keys only the recipients' devices hold. The server stores and forwards **ciphertext** it cannot read. Consequences for the design: the server cannot search or moderate content, push notifications cannot contain text, multi-device support needs per-device keys, and groups use sender keys for efficiency. The delivery architecture above stays the same.

## Step 7 — Storage growth and retention

At ~300 TB/year (more with replication), decide with the product team:

- **Retention**: keep everything forever, or only N years? Users can delete chats.
- **Tiering**: recent months in the hot database, older messages compacted to cheaper storage and fetched on demand.
- **Compaction and TTLs** in Cassandra for disappearing messages.

## Step 8 — Failures and bottlenecks

| Failure | Mitigation |
| --- | --- |
| A gateway crashes | Its clients reconnect elsewhere and sync; the registry entries expire |
| Session registry (Redis) unavailable | Messages are still stored; delivery falls back to push and client sync; Redis cluster with replicas |
| Messages DB node down | Replication factor 3 with quorum writes and reads keeps working ([PACELC](/notes/system-design/pacelc-theorem/)) |
| Hot group or celebrity broadcast | Asynchronous fan-out, batching per gateway, pull-based delivery for very large channels |
| Region outage | Users reconnect to another region; replicated data (with some replication lag) |
| Reconnect storm after a deployment | Gradual draining, jittered backoff, cheap resumption |

Key SLIs: message delivery latency (send → delivered) at p50/p99, send success rate, connection success rate, sync latency, push delivery rate.

## Interview questions to practise

**1. How does a message get from one user to another?**
The sender's WebSocket gateway forwards it to the chat service, which authorises, assigns an ID and a per-conversation sequence number, stores it durably, acks the sender, looks up the recipient's connected devices in a session registry, and pushes it through their gateways — or sends a push notification and lets the device sync on reconnect.

**2. How do you guarantee messages are not lost or duplicated?**
Store before acknowledging; senders retry from a local outbox with a client message ID used as an idempotency key; recipients sync by sequence number after reconnects and de-duplicate by message ID.

**3. How do you keep message order consistent?**
Assign a monotonically increasing sequence per conversation from a single owner or an atomic counter, and have clients sort by sequence instead of device timestamps.

**4. How do you design group messaging for large groups?**
Store each message once in the group's partition, fan out delivery asynchronously, batching per gateway, push-notify offline members with collapsing, track read state as `last_read_seq` per member, and use pull-based delivery for very large broadcast channels.

**5. How would you implement online presence at scale?**
Heartbeat-refreshed TTL keys in Redis; record last seen on expiry; clients subscribe only to the presence of contacts currently visible; throttle updates; enforce privacy settings on the server.

## Key takeaways

- A stateful WebSocket gateway fleet plus a session registry routes messages to connected devices.
- Store first, then acknowledge; use client IDs for idempotency and sequence numbers for sync and ordering.
- A wide-column store partitioned by conversation handles the write volume and history reads.
- Fan out group messages asynchronously; keep presence cheap and subscription-based.
- Offline users get push notifications and catch up by syncing from their last sequence number.

**Next:** a read-heavy ranking problem — [design a social media feed](/notes/system-design/design-social-feed/).
