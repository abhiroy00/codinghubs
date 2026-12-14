---
title: Long Polling, WebSockets and SSE
description: How servers push real-time updates to browsers and apps — short polling, long polling, Server-Sent Events and WebSockets compared, how each works on the wire, scaling stateful connections with pub/sub fan-out, reconnection and missed messages, load balancers and proxies, mobile push, and when to use which.
---

## The idea in one sentence

**HTTP was designed for the client to ask and the server to answer, so to send updates the moment something happens — a chat message, a live quiz question, a "class is starting" alert — we use techniques that keep a channel open: long polling holds a request open until there is news, Server-Sent Events stream updates one way from server to client, and WebSockets open a two-way connection.**

## A real-life picture: waiting for your food order

- **Short polling** — you walk to the counter every 30 seconds: "Is my order ready?" "No." "Is it ready?" "No." Lots of wasted trips, and you may wait up to 30 seconds after it is ready.
- **Long polling** — you ask once, and the cook says "wait here, I'll tell you the moment it's ready". When it is, you get it, then you ask again for the next item.
- **Server-Sent Events** — the restaurant gives you a **buzzer**. It buzzes whenever your order has news. Communication goes one way: restaurant → you.
- **WebSockets** — you get a **walkie-talkie** to the kitchen. Either side can talk at any time.

## Short polling

The client asks repeatedly on a timer:

```javascript
setInterval(async () => {
  const response = await fetch('/api/notifications?since=' + lastSeenId)
  const items = await response.json()
  if (items.length) showNotifications(items)
}, 10_000)
```

- ✔ Trivial; works everywhere; stateless servers.
- ✘ Wasteful: most requests return nothing, and each costs a full HTTP request (headers, auth, database query).
- ✘ Delay up to the polling interval.
- **Use when** updates are infrequent and a delay of a few seconds to minutes is fine ("check every 60 s whether my report is ready").

## Long polling

The client sends a request; the server **does not answer until there is new data** (or a timeout, say 30 s). As soon as the client receives a response, it sends the next request.

```text
 Client                         Server
   │── GET /updates?after=41 ──►│  (holds the request open…)
   │                            │  …message 42 arrives after 7 s
   │◄──── 200 [message 42] ─────│
   │── GET /updates?after=42 ──►│  (holds again…)
   │                            │  …30 s pass, nothing new
   │◄──── 204 No Content ───────│
   │── GET /updates?after=42 ──►│
```

- ✔ Near-instant delivery over plain HTTP; works through almost any proxy and firewall.
- ✔ The `after=` cursor means missed messages are fetched on the next request.
- ✘ A new request after every message — overhead at high message rates.
- ✘ Each waiting client holds a server connection; servers need an asynchronous design to hold many cheaply.
- **Use when** you need near-real-time updates but WebSockets or SSE are not available, or as a fallback.

## Server-Sent Events (SSE)

The client opens **one long-lived HTTP response** that the server keeps writing to, in a simple text format. The browser's built-in `EventSource` API handles parsing and **automatic reconnection**.

On the wire (`Content-Type: text/event-stream`):

```text
id: 42
event: class-starting
data: {"session_id": 991, "starts_in_minutes": 5}

id: 43
event: notification
data: {"title": "Assignment graded", "score": 18}

: keep-alive comment, sent every 15 s so proxies do not close an idle connection

```

In the browser:

```javascript
const source = new EventSource('/api/stream')          // sends cookies for same-origin requests

source.addEventListener('class-starting', event => {
  const data = JSON.parse(event.data)
  showBanner(`Your class starts in ${data.starts_in_minutes} minutes`)
})

source.addEventListener('notification', event => addNotification(JSON.parse(event.data)))

source.onerror = () => console.log('connection lost, the browser will reconnect automatically')
```

When the browser reconnects, it sends **`Last-Event-ID: 43`**, so the server can resend anything newer — missed events are recovered automatically if the server keeps a short history.

- ✔ Simple: plain HTTP, text format, built-in reconnection and resume.
- ✔ Works well with HTTP/2 (many streams over one connection) and with existing auth cookies, proxies and load balancers (with buffering disabled).
- ✘ **One direction only** (server → client). Client-to-server messages use ordinary HTTP requests — which is often perfectly fine.
- ✘ Text only (send JSON; binary must be encoded).
- ✘ Over HTTP/1.1, browsers allow only about 6 connections per domain — several tabs can exhaust them; HTTP/2 removes this limit.
- **Use for** notifications, live scores and dashboards, progress updates for long jobs, and **streaming AI responses token by token** (exactly how most chat-style AI interfaces stream answers — Module 10).

## WebSockets

A WebSocket starts as an HTTP request that asks to **upgrade** the connection. After the server agrees, the same TCP connection carries **framed messages in both directions** for as long as it stays open.

```text
 Client → GET /ws HTTP/1.1
          Upgrade: websocket
          Connection: Upgrade
          Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==
          Sec-WebSocket-Version: 13

 Server ← HTTP/1.1 101 Switching Protocols
          Upgrade: websocket
          Connection: Upgrade
          Sec-WebSocket-Accept: s3pPLMBiTxaQ9kYGzzhZRbK+xOo=

 …from now on: binary/text frames both ways, small headers (2–14 bytes per frame)…
```

In the browser:

```javascript
const socket = new WebSocket('wss://live.example.com/ws?room=batch-204')

socket.addEventListener('open', () => {
  socket.send(JSON.stringify({ type: 'join', room: 'batch-204' }))
})

socket.addEventListener('message', event => {
  const message = JSON.parse(event.data)
  if (message.type === 'chat') addChatMessage(message)
  if (message.type === 'quiz-question') showQuestion(message)
})

function answer(questionId, choice) {
  socket.send(JSON.stringify({ type: 'quiz-answer', questionId, choice }))
}
```

- ✔ Full duplex, low latency, very little per-message overhead — the best choice for high-frequency, two-way interaction.
- ✔ Text or binary messages.
- ✘ **No built-in reconnection, resume, or message acknowledgements** — you build them (or use a library such as Socket.IO).
- ✘ A separate protocol: some corporate proxies and firewalls interfere; load balancers must support upgrades and long-lived connections.
- ✘ Stateful connections make scaling and deployments harder (see below).
- **Use for** chat, live class interaction, collaborative editing, multiplayer games, live coding sessions, trading screens.

## Side-by-side comparison

| | Short polling | Long polling | SSE | WebSockets |
| --- | --- | --- | --- | --- |
| Direction | Client asks | Client asks, server answers when ready | Server → client | Both ways |
| Latency | Up to the interval | Near real time | Real time | Real time |
| Overhead per update | Full request | Full request | Tiny | Tiny |
| Protocol | HTTP | HTTP | HTTP | Upgraded to WebSocket protocol |
| Reconnect and resume | N/A | Via cursor | Built in (`Last-Event-ID`) | Build it yourself |
| Binary data | Yes | Yes | No (text) | Yes |
| Proxy/firewall friendliness | Excellent | Excellent | Good | Usually good, occasionally blocked |
| Server connections held | None between polls | One per waiting client | One per client | One per client |
| Best for | Rare updates | Fallback, simple near-real-time | Notifications, feeds, AI streaming | Chat, games, collaboration |

**Rule of thumb:** if data flows mostly server → client, start with **SSE**. Choose **WebSockets** when the client also sends frequent messages over the same channel. Use **polling** when updates are rare or delays are acceptable.

## Scaling real-time connections

Ordinary HTTP servers are stateless; real-time servers are not — each holds thousands of open connections, and each connection lives on **one specific server**.

### 1. Handle many connections per server

Use an asynchronous server (Node.js, Go, Python asyncio with FastAPI/uvicorn, Elixir/Phoenix, Java Netty). One well-tuned server can hold tens to hundreds of thousands of mostly idle connections; raise OS limits such as open file descriptors. Memory per connection (buffers, user state) usually becomes the limit.

### 2. Fan out messages across servers with pub/sub

Student A is connected to server 1 and student B to server 2, both in the batch-204 chat. When A sends a message, server 1 must get it to B on server 2:

```text
 Student A ──WS──► Server 1 ──publish "room:batch-204"──► Redis Pub/Sub / NATS / Kafka
                                                              │
                         ┌────────────────────────────────────┤
                         ▼                                    ▼
                     Server 1 ──WS──► Student C          Server 2 ──WS──► Student B
 (each server subscribes to the rooms of its connected users and pushes to them)
```

Each server subscribes to the channels its connected clients care about ([publish–subscribe](/notes/system-design/publish-subscribe/)). Messages that must be stored (chat history) are also written to a database; the pub/sub layer is only for live delivery.

### 3. Keep track of presence

"Who is online in this class?" — store presence in Redis with expiring keys refreshed by heartbeats, so crashed servers' users disappear automatically.

### 4. Load balancers and proxies

- Use an L7 load balancer that supports WebSocket upgrades (or L4 pass-through), with **long idle timeouts** (or application heartbeats every 20–30 s to keep connections alive).
- Sticky sessions are not required if every server can serve any user via pub/sub, but long-polling fallbacks (for example in Socket.IO) do need stickiness.
- For SSE through Nginx, disable response buffering (`proxy_buffering off;` or the `X-Accel-Buffering: no` header) or events will arrive in clumps.

```nginx
location /ws/ {
    proxy_pass http://realtime;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_read_timeout 3600s;
}

location /api/stream {
    proxy_pass http://realtime;
    proxy_http_version 1.1;
    proxy_set_header Connection "";
    proxy_buffering off;
    proxy_read_timeout 3600s;
}
```

### 5. Deployments and reconnect storms

Deploying a real-time server drops all its connections, and every client reconnects at once — a **thundering herd** that can overload authentication and databases. Mitigations: drain servers gradually, ask clients to reconnect with **exponential backoff and jitter**, and make reconnection cheap (resume tokens, cached auth).

## Reliability: not losing messages

Connections drop all the time on mobile networks. Design for it:

1. Give every message a **sequence number or ID** per channel.
2. On reconnect, the client sends the last ID it received (`Last-Event-ID` for SSE, a `resume` message for WebSockets).
3. The server replays newer messages from a short buffer (Redis Stream, Kafka, or the database).
4. Clients **deduplicate** by ID.
5. For important actions (submit a quiz answer), require an **acknowledgement** from the server and retry until acknowledged — or simply send them as normal HTTP POST requests with idempotency keys.

## Security

- **Authenticate** the connection: cookies (same-origin) or a short-lived token. Avoid long-lived tokens in WebSocket URLs, because URLs end up in logs; prefer a cookie or a one-time ticket fetched just before connecting.
- **Check the `Origin` header** on WebSocket upgrades to prevent cross-site WebSocket hijacking.
- **Authorise every subscription and message** ("may this student join room batch-204?"), not just the initial connection.
- **Rate limit** messages per connection, cap message size, and disconnect abusive clients.
- Always use **`wss://`** and HTTPS.

## Mobile apps: push notifications

When a mobile app is in the background, the operating system suspends it and its sockets. To reach users then, use **platform push**: Firebase Cloud Messaging (Android, and iOS via APNs) or Apple Push Notification service, often through Expo push in React Native apps. Typical design: WebSocket or SSE while the app is open, push notifications when it is not.

## Common mistakes

- **WebSockets for one-way updates** where SSE would be simpler.
- **Short polling every second** for thousands of users.
- **No reconnection with backoff**, or reconnecting all clients at the same instant.
- **No message IDs**, so dropped connections silently lose messages.
- **Proxy buffering left on for SSE**, or idle timeouts that kill quiet connections.
- **Authorising only at connect time**, not per room or message.
- **Storing important data only in the live channel** instead of the database.
- **Assuming one server** — forgetting cross-server fan-out.

## Interview questions to practise

**1. Compare long polling, SSE and WebSockets.**
Long polling holds an HTTP request until data is ready, then the client re-requests — near real time over plain HTTP but with per-message request overhead. SSE streams server-to-client events over one HTTP response with built-in reconnect and resume. WebSockets upgrade to a full-duplex connection with minimal framing — best for frequent two-way messaging, but you build reconnection and acknowledgements.

**2. How would you design live notifications for a learning platform's web app?**
SSE from a notification endpoint: events carry IDs, the server keeps a short replay buffer so reconnecting clients resume with `Last-Event-ID`, user actions go through normal REST calls, servers fan out via pub/sub, and mobile apps in the background receive platform push notifications.

**3. Users connected to different WebSocket servers must chat in the same room. How?**
Each server subscribes to the room channel in a pub/sub system (Redis Pub/Sub, NATS, Kafka); a message received by any server is persisted and published, and every subscribed server pushes it to its local connections in that room.

**4. What happens when you deploy a WebSocket server, and how do you handle it?**
All its connections drop and clients reconnect simultaneously, which can overload the system. Drain servers gradually, have clients reconnect with exponential backoff and jitter, keep reconnection cheap, and let clients resume from their last message ID.

**5. How do you secure a WebSocket endpoint?**
Use `wss://`, authenticate with a cookie or short-lived ticket, validate the `Origin` header, authorise every room subscription and message, limit message size and rate, and close idle or abusive connections.

## Key takeaways

- Polling is simple but wasteful; long polling is near real time over plain HTTP.
- SSE is the simplest real-time option for server → client streams, with built-in reconnect and resume.
- WebSockets give full-duplex, low-latency messaging, at the cost of more work and stateful scaling.
- Scale with async servers, pub/sub fan-out, presence in Redis, upgrade-aware proxies and backoff on reconnect.
- Give messages IDs and resume after reconnects; use platform push for background mobile apps.

**Next:** combine Kafka and WebSockets into a live notification system in the [Module 6 lab](/notes/system-design/lab-kafka-websocket-notifications/).
