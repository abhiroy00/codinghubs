---
title: TCP and UDP
description: The two main ways programs send data over the internet — how TCP makes delivery reliable and ordered, why UDP is faster, QUIC, and what it all means for latency and scale.
---

## The idea in one sentence

**TCP and UDP are the two main transport protocols: TCP delivers data reliably and in order, like a registered courier who confirms every parcel; UDP just sends data and hopes it arrives, like dropping postcards in a postbox — much faster, but with no guarantees.**

Both sit at layer 4 of the [OSI model](/notes/system-design/osi-model/). Both use **ports** to deliver data to the right program on a machine. Underneath, both rely on IP, which only does "best effort" delivery: packets may be lost, duplicated, delayed or arrive out of order. TCP hides all of that from you. UDP does not.

## A real-life picture

- **TCP is a phone call.** You dial, the other person answers ("hello?" / "hello!"), and only then do you talk. If they miss a sentence, they say "sorry, say that again". When you are done, you both say goodbye. Reliable and orderly — but the setup takes time, and one missed sentence pauses the whole conversation until it is repeated.
- **UDP is a live radio broadcast or shouting across a playground.** You just send. No setup, no confirmation. If a listener misses a word, the broadcast does not stop for them. Perfect when *fresh* matters more than *complete*.

## TCP in detail

TCP (Transmission Control Protocol) turns IP's unreliable packet delivery into a reliable, ordered **byte stream** between two programs. To do that it adds several mechanisms.

### 1. Connections and the three-way handshake

Before any data flows, the client and server set up a connection:

```text
Client                                   Server
  │ ─── SYN (seq = x) ──────────────────►  │   "I want to talk; my numbers start at x"
  │ ◄── SYN-ACK (seq = y, ack = x+1) ────  │   "OK; mine start at y; I got your x"
  │ ─── ACK (ack = y+1) ────────────────►  │   "Got your y"
  │ ═══════════ data can flow ═══════════  │
```

That costs **one full round trip (RTT)** before the first byte of real data can be sent. Between Delhi and Mumbai that might be 30 ms; between India and the USA, 200 ms or more. Remember this number — it matters for latency.

### 2. Sequence numbers and acknowledgements

Every byte TCP sends has a **sequence number**. The receiver replies with **acknowledgements (ACKs)** saying "I have received everything up to byte N". This lets TCP:

- **Detect loss:** if an acknowledgement does not arrive in time, or the receiver keeps acknowledging the same byte (duplicate ACKs), the sender knows something was lost.
- **Retransmit** the lost data.
- **Reorder:** the receiver puts segments back in the correct order before handing them to the program.
- **Remove duplicates** that the network may have created.

The program reading from a TCP socket simply sees a clean stream of bytes, exactly in the order they were sent.

### 3. Flow control — do not drown the receiver

The receiver advertises a **window**: "I have room for 64 KB more". The sender never has more unacknowledged data in flight than the window allows. If the receiving program reads slowly, the window shrinks and the sender slows down automatically.

### 4. Congestion control — do not drown the network

Even if the receiver is fast, the network between them may be crowded. TCP starts cautiously (**slow start**: send a little, then double the amount each round trip while everything is acknowledged), and backs off when it detects loss, which usually means a congested link somewhere. Modern algorithms such as CUBIC and BBR tune this behaviour, but the consequence for designers is the same:

> A brand-new TCP connection is slow. It needs a handshake and then several round trips to "ramp up" to full speed. A connection that is **reused** is already warm.

This is why connection reuse (keep-alive and connection pools) is one of the cheapest performance wins in any system.

### 5. Closing the connection

A connection is closed with FIN and ACK messages in each direction (a four-way close). The side that closes first keeps the connection in a **TIME_WAIT** state for a while (often 60 seconds on Linux) so that late packets from the old connection are not mistaken for a new one. Systems that open and close huge numbers of short connections to the same destination can run out of local ports because of this — one more reason to reuse connections.

### 6. Head-of-line blocking

Because TCP delivers bytes strictly in order, one lost packet holds back everything behind it, even data that has already arrived, until the lost packet is re-sent. On a lossy mobile network this causes visible stalls. Keep it in mind; it is the main reason QUIC exists.

### The TCP header

A TCP header is **20 bytes minimum** (up to 60 with options) and carries source and destination ports, sequence and acknowledgement numbers, flags (SYN, ACK, FIN, RST…), the window size and a checksum.

## UDP in detail

UDP (User Datagram Protocol) is almost the opposite. It adds just enough to IP to reach the right program:

- **No connection, no handshake.** The first packet carries real data.
- **Independent datagrams.** Each message is a separate packet with clear boundaries.
- **No delivery guarantee, no ordering, no retransmission, no congestion control.**
- **A tiny 8-byte header:** source port, destination port, length and checksum.

If the application needs reliability, it must build it itself — and many do, in exactly the amount they need.

## TCP vs UDP side by side

| | TCP | UDP |
| --- | --- | --- |
| Connection | Handshake required (1 RTT) | None — send immediately |
| Reliability | Lost data is detected and re-sent | Lost data is gone |
| Order | Bytes delivered in order | Datagrams may arrive in any order |
| Data model | Continuous byte stream | Separate messages (datagrams) |
| Flow and congestion control | Built in | None (application's job) |
| Header size | 20–60 bytes | 8 bytes |
| Broadcast / multicast | No | Yes |
| Speed of first byte | Slower (handshake) | Fastest |
| Typical uses | Web pages, REST and gRPC APIs, databases, email, file transfer, SSH | DNS, video calls, live streaming, online games, VoIP, telemetry, QUIC / HTTP/3 |

## When to choose which

Ask one question: **is it worse for this data to arrive late, or to not arrive at all?**

- **Late is fine, missing is not → TCP.** A bank transfer, a database query, a web page, a chat message. Every byte matters.
- **Missing is fine, late is useless → UDP.** In a video call, a frame that arrives 300 ms late is worthless — it is better to skip it and show the next one. In a multiplayer game, the newest position of a player replaces the old one. In DNS, a single small question and answer fits in one packet; if it is lost, the client simply asks again.

### Why DNS uses UDP (mostly)

A DNS lookup is one small question and one small answer. Using TCP would mean a handshake round trip before the question, doubling the time for every lookup. Over UDP the whole lookup is one round trip. DNS falls back to TCP when an answer is too large for one UDP packet, and for zone transfers between DNS servers.

## QUIC and HTTP/3: reliability rebuilt on UDP

TCP is built into operating system kernels and network equipment everywhere, which makes it very hard to change. So the newest generation of web transport was built **on top of UDP** instead:

- **QUIC** provides reliable, ordered, congestion-controlled streams — like TCP — but implements them in user space over UDP.
- It combines the transport and TLS 1.3 handshakes, so a new connection needs **one round trip** instead of two, and a returning client can sometimes send data immediately (0-RTT).
- It carries **many independent streams** in one connection; a lost packet only stalls the stream it belongs to, which removes TCP's head-of-line blocking.
- Connections survive **network changes** — moving from Wi-Fi to mobile data — because they are identified by a connection ID rather than by IP and port.

**HTTP/3** is HTTP running over QUIC. Most major browsers, CDNs and large sites already support it; your server or CDN advertises it and clients upgrade automatically.

## Putting numbers on it: the cost of a new connection

Suppose a user in Delhi calls an API hosted in Virginia, USA, with a round-trip time of about 220 ms.

| Step | Round trips | Time |
| --- | --- | --- |
| TCP handshake | 1 | 220 ms |
| TLS 1.3 handshake | 1 | 220 ms |
| HTTP request and response | 1 | 220 ms |
| **First response with a brand-new connection** | **3** | **≈ 660 ms** |
| **Same request on a reused, warm connection** | **1** | **≈ 220 ms** |

(DNS lookup time comes on top for a brand-new name.) With an older TLS 1.2 handshake, the new-connection cost is one round trip more again. Three design lessons fall straight out of this table:

1. **Reuse connections** (HTTP keep-alive, HTTP/2 multiplexing, connection pools).
2. **Move servers closer to users** (CDNs, edge locations, multi-region deployment) — you cannot make light faster, but you can shorten the distance.
3. **Prefer protocols with fewer round trips** (TLS 1.3, HTTP/3 where available).

## TCP and UDP in system design

- **Connection pooling to databases.** Opening a PostgreSQL connection means a TCP handshake, often TLS, authentication and server-side setup — easily several milliseconds and real memory on the database. Applications keep a **pool** of open connections and reuse them; tools like PgBouncer pool connections for many app servers at once.
- **Keep-alive between services.** Service-to-service HTTP calls should reuse connections. HTTP/2 and gRPC go further and send many requests over one connection at the same time.
- **Long-lived connections need different load balancing.** WebSocket chat or live-update connections stay open for hours. A load balancer that spreads *new connections* evenly can still end up with uneven *load* as connections pile up; long-lived connection systems need connection limits and careful draining when servers are replaced.
- **Timeouts at every layer.** Always set connect timeouts and read timeouts on outgoing calls. A TCP connection to a dead server can otherwise hang for minutes, tying up threads and cascading into an outage (see the circuit breaker note in Module 7).
- **Ephemeral port exhaustion.** A client making thousands of new short connections per second to one destination can run out of local ports because of TIME_WAIT. Reusing connections fixes it.
- **UDP needs application-level care.** If you use UDP for telemetry or real-time data, decide what happens on loss (ignore, re-send, or send the latest state), and protect against floods, because UDP has no handshake to slow down abuse.

## Try it yourself: a tiny TCP and UDP example in Python

A minimal TCP echo server and client. TCP needs a connection; the server reads a stream of bytes:

```python
# tcp_echo_server.py
import socket

server = socket.socket(socket.AF_INET, socket.SOCK_STREAM)   # SOCK_STREAM = TCP
server.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
server.bind(("0.0.0.0", 9000))
server.listen()
print("TCP server listening on port 9000")

while True:
    conn, addr = server.accept()          # completes the three-way handshake
    with conn:
        data = conn.recv(1024)
        conn.sendall(b"echo: " + data)
```

```python
# tcp_client.py
import socket

with socket.create_connection(("127.0.0.1", 9000), timeout=3) as conn:
    conn.sendall(b"hello")
    print(conn.recv(1024))                # b'echo: hello'
```

The same idea with UDP — no `listen`, no `accept`, no connection:

```python
# udp_server.py
import socket

sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)       # SOCK_DGRAM = UDP
sock.bind(("0.0.0.0", 9001))
while True:
    data, addr = sock.recvfrom(1024)      # each call receives one whole datagram
    sock.sendto(b"echo: " + data, addr)
```

```python
# udp_client.py
import socket

sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
sock.settimeout(2)
sock.sendto(b"hello", ("127.0.0.1", 9001))
try:
    print(sock.recvfrom(1024))
except socket.timeout:
    print("no reply - with UDP, the application decides whether to retry")
```

Stop the UDP server and run the UDP client: it sends happily and simply gets no reply. Do the same with TCP and the client fails immediately with "connection refused". That difference *is* the difference between the protocols.

You can watch the TCP handshake with Wireshark, or on Linux with `sudo tcpdump -i lo port 9000` while running the TCP client: you will see the SYN, SYN-ACK and ACK before your data.

## Common mistakes

- **"UDP is always faster, so use it for my API."** Without reliability you must rebuild it yourself, and you lose decades of tuning in TCP. Use UDP only when loss is acceptable or you need its specific properties (or use QUIC, which did that work for you).
- **Opening a new connection per request.** The handshake and slow start cost far more than the request itself for small payloads.
- **No timeouts.** Default timeouts are often minutes long or infinite.
- **Assuming one `send` equals one `recv` in TCP.** TCP is a byte stream: one send can arrive in several reads, and several sends can arrive in one. Protocols on top of TCP need message framing (a length prefix or a delimiter). UDP, by contrast, keeps message boundaries.
- **Forgetting that UDP can be spoofed easily**, which makes it a common tool for amplification attacks. Public UDP services need rate limits.

## Interview questions to practise

**1. Explain the TCP three-way handshake and its cost.**
The client sends SYN, the server replies SYN-ACK, the client replies ACK. It synchronises sequence numbers and confirms both sides can send and receive. It costs one round trip before any application data can be sent, so on a 200 ms path the first useful byte is already 200 ms late — which is why connection reuse and nearby servers matter.

**2. How does TCP guarantee reliable, ordered delivery over an unreliable network?**
Sequence numbers on every byte, acknowledgements from the receiver, retransmission of data that is not acknowledged in time, reordering of out-of-order segments, discarding of duplicates, and checksums to detect corruption.

**3. Why do video calls and games prefer UDP?**
For real-time data, late data is useless. TCP would pause the whole stream to re-send a lost packet (head-of-line blocking), adding delay. With UDP the application can skip lost data and use the newest data instead, and it can add only the minimal reliability it needs.

**4. What is QUIC and what problems does it solve?**
A transport protocol built on UDP that provides TCP-like reliable streams with TLS 1.3 built in. It saves a round trip on connection setup, avoids head-of-line blocking across streams, and keeps connections alive when a device changes networks. HTTP/3 runs on it.

**5. Your service makes 5,000 outgoing HTTP calls per second to another service and starts failing with "cannot assign requested address". What is happening?**
It is probably opening a new TCP connection for every call and exhausting local ephemeral ports, which are held in TIME_WAIT after each close. Fix it by reusing connections (keep-alive / a connection pool, or HTTP/2), not by tweaking kernel settings first.

## Key takeaways

- TCP = reliable, ordered byte stream with a handshake, acknowledgements, retransmission, flow control and congestion control.
- UDP = fast, connectionless datagrams with no guarantees and an 8-byte header.
- Choose by asking whether late data or missing data is worse.
- New connections are expensive (handshakes plus slow start); reuse them with keep-alive, pools and HTTP/2.
- QUIC/HTTP/3 rebuilds reliability on UDP to cut handshake time and remove head-of-line blocking.

**Next:** before a connection can be opened, the client must turn a name into an IP address. Continue with [DNS](/notes/system-design/dns/).
