---
title: The OSI Model
description: The seven layers data passes through between two computers, what each layer adds, how it maps to TCP/IP, and why "layer 4" and "layer 7" matter in system design.
---

## The idea in one sentence

**The OSI model is a seven-layer map of how data travels from a program on one computer to a program on another, where each layer does one job and relies on the layer below it.**

OSI stands for *Open Systems Interconnection*. Real networks do not run "the OSI protocol" — the internet runs the TCP/IP suite — but the OSI model gives everyone a shared vocabulary. When an engineer says "that's a layer 7 load balancer" or "the problem is at layer 3", they are using this map.

## A real-life picture: sending a parcel

Suppose you send a gift to a friend in another city.

1. You write a **message** in a card (the content).
2. You put it in a gift box and **wrap** it in a format your friend can open.
3. You agree with your friend that you will **send several boxes** and they should check that all arrived (a session).
4. The courier puts each box in a **numbered packet**, so lost ones can be re-sent and they can be put back in order.
5. The courier labels it with the **destination city address** and picks a route through hubs.
6. Each van carries it **one hop** — from your house to the local hub, from that hub to the next.
7. Physically, it moves along **roads**.

At the other end, everything is reversed: the van unloads, the hub reads the address, the packets are checked and ordered, the box is unwrapped, and your friend reads the card. Each step only cares about its own job. The van driver never reads your card. That separation is exactly what the OSI layers provide.

## The seven layers

Layers are numbered from the bottom (the physical wire) to the top (your application). A common memory aid, from layer 1 upwards, is **"Please Do Not Throw Sausage Pizza Away"** — Physical, Data link, Network, Transport, Session, Presentation, Application.

| # | Layer | Its job | Unit of data | Examples |
| --- | --- | --- | --- | --- |
| 7 | Application | The protocols programs use to talk | Data / message | HTTP, HTTPS, DNS, SMTP, gRPC, WebSocket |
| 6 | Presentation | Formats, encoding, encryption, compression | Data | TLS encryption, JSON/UTF-8, gzip |
| 5 | Session | Opening, managing and closing conversations | Data | Session setup, TLS session resumption, RPC sessions |
| 4 | Transport | End-to-end delivery between programs, using ports | Segment (TCP) / datagram (UDP) | TCP, UDP, QUIC |
| 3 | Network | Addressing and routing between networks | Packet | IP (IPv4/IPv6), ICMP, routers |
| 2 | Data link | Delivery to the next device on the same local network | Frame | Ethernet, Wi-Fi (802.11), MAC addresses, switches |
| 1 | Physical | Turning bits into signals on a medium | Bits | Copper cables, fibre, radio, network cards |

Let us look at each one in plain words.

### Layer 1 — Physical

This layer moves raw **bits** — ones and zeros — as electrical pulses on copper, flashes of light in fibre, or radio waves for Wi-Fi and mobile. It cares about voltages, frequencies, connectors and cable lengths. A cut fibre or a loose cable is a layer 1 problem.

### Layer 2 — Data link

This layer moves data between two devices **on the same local network**, such as your laptop and your Wi-Fi router. Every network card has a hardware address called a **MAC address** (for example `3c:22:fb:91:0a:4e`). Data is wrapped in a **frame** with the source and destination MAC addresses and an error check. **Switches** work here: they learn which MAC address is on which port and forward frames only where needed.

Important: a MAC address is only meaningful **one hop at a time**. As your data crosses the internet, the MAC addresses are rewritten at every router, while the IP addresses stay the same.

### Layer 3 — Network

This layer gets a **packet** from the source machine to the destination machine, possibly across many networks. It uses **IP addresses** (see [IP addressing](/notes/system-design/ip-addressing/)). **Routers** work here: each router looks at the destination IP address, checks its routing table, and forwards the packet one step closer. ICMP — the protocol behind `ping` and `traceroute` — also lives here.

Layer 3 is "best effort": packets can be lost, duplicated or arrive out of order. Fixing that is the next layer's job.

### Layer 4 — Transport

IP delivers to a **machine**; the transport layer delivers to the right **program** on that machine, using **port numbers**. It also decides *how* data is delivered:

- **TCP** — reliable, ordered, with flow and congestion control. Used for web pages, APIs, databases.
- **UDP** — no guarantees, but very little overhead. Used for DNS, video calls, gaming, and as the base for QUIC.

The next note, [TCP and UDP](/notes/system-design/tcp-and-udp/), covers this layer in depth.

### Layer 5 — Session

This layer manages a **conversation** between two programs — setting it up, keeping it going and closing it, possibly resuming it after an interruption. In the modern internet, this job is mostly done inside other protocols (TLS session resumption, HTTP keep-alive, RPC frameworks) rather than by a separate protocol, which is why layers 5 and 6 are often blurred together.

### Layer 6 — Presentation

This layer makes sure data is in a **format both sides understand**: character encoding (UTF-8), data formats (JSON, Protocol Buffers), compression (gzip, Brotli), and **encryption** (TLS). When your browser decrypts an HTTPS response, that is presentation-layer work.

### Layer 7 — Application

The protocols programs use directly: **HTTP** for the web, **DNS** for names, **SMTP** for email, **gRPC** and **WebSocket** for services and live updates. "Application layer" does not mean *your* application — it means the protocol your application speaks.

## Encapsulation: each layer wraps the one above

When data is sent, it travels **down** the layers. Each layer adds its own **header** (and sometimes a trailer) around what it received — like putting a letter in an envelope, then in a parcel, then in a mail bag:

```text
L7  HTTP request:                                  [ GET /index.html ... ]
L4  TCP adds ports and sequence numbers:     [TCP hdr | GET /index.html ... ]
L3  IP adds source/destination addresses: [IP hdr | TCP hdr | GET /index.html ... ]
L2  Ethernet adds MAC addresses + check: [Eth hdr | IP hdr | TCP hdr | data ... | CRC]
L1  Sent as bits:  0110100101010110100010111010 ...
```

At the receiver, data travels **up** the layers, and each layer removes its own header and hands the rest upward. This is called **decapsulation**.

Each header costs bytes. On a typical Ethernet link, a frame carries at most 1,500 bytes of IP packet (the **MTU**, maximum transmission unit). With 20 bytes of IPv4 header and 20 bytes of TCP header, about **1,460 bytes** of your actual data fit in one packet. A 1 MB file is therefore sent as roughly 700 packets — one reason why fewer, larger responses and compression make systems faster.

## The TCP/IP model: what the internet actually uses

The internet is built on the **TCP/IP model**, which has fewer layers. It maps onto OSI like this:

| TCP/IP layer | OSI layers it covers | Protocols |
| --- | --- | --- |
| Application | 7, 6, 5 | HTTP, TLS, DNS, SMTP, gRPC |
| Transport | 4 | TCP, UDP, QUIC |
| Internet | 3 | IP, ICMP |
| Link (network access) | 2, 1 | Ethernet, Wi-Fi |

In practice, engineers use the **OSI numbers** (L3, L4, L7) as names, even when talking about TCP/IP networks. You will hear "L4 load balancer" and "L7 firewall", never "transport-layer-of-TCP/IP load balancer".

## A full trip: what happens when you load a page

You open `https://example.com` in your browser. Simplified:

1. **L7 — DNS:** the browser asks DNS for the IP address of `example.com` (see [DNS](/notes/system-design/dns/)).
2. **L4 — TCP:** your machine opens a TCP connection to that IP on port 443 (the three-way handshake).
3. **L6 — TLS:** the two sides perform a TLS handshake, agree on keys and start encrypting.
4. **L7 — HTTP:** the browser sends `GET /` inside the encrypted channel.
5. **L4 → L3 → L2 → L1:** the request is split into segments, wrapped in IP packets, wrapped in Wi-Fi frames, and sent as radio signals to your router.
6. **L3 hops:** across the internet, routers read only the IP header to forward packets; at every hop the L2 frame is rebuilt with new MAC addresses.
7. **At the server,** everything is unwrapped in reverse; the web server reads the HTTP request and sends a response the same way back.

The [hands-on lab](/notes/system-design/lab-trace-a-web-request/) for this module traces exactly this trip with real tools.

## Why layers matter in system design

### Layer 4 vs layer 7 load balancers

This is the most common place the OSI model appears in design discussions.

| | L4 load balancer | L7 load balancer |
| --- | --- | --- |
| What it sees | IP addresses and ports only | The full request: URL path, headers, cookies, method |
| Routing decisions | "Send this connection to server 3" | "Send `/api/videos` to the video service and `/api/users` to the user service" |
| TLS | Usually passes it through untouched | Usually terminates it (decrypts) to read the request |
| Speed and cost | Very fast, very cheap per request | More CPU per request |
| Works for | Any TCP/UDP traffic: databases, game servers, MQTT | HTTP, HTTP/2, gRPC, WebSocket |
| Examples | AWS Network Load Balancer, HAProxy in TCP mode | AWS Application Load Balancer, Nginx, Envoy, HAProxy in HTTP mode |

Choose L4 when you need raw speed or are balancing non-HTTP traffic. Choose L7 when you need smart routing, header-based decisions, caching, authentication checks or detailed request metrics. Large systems often use both: an L4 balancer at the edge, spreading traffic over a fleet of L7 proxies.

### Firewalls and security

- **L3/L4 firewalls** (security groups, network ACLs) allow or block by address, port and protocol: "allow TCP 5432 from 10.0.2.0/24".
- **L7 firewalls** (web application firewalls, WAFs) inspect requests: block SQL-injection patterns, limit requests to a login URL, reject oversized bodies.

### Debugging by layer

When something "does not work", walking up the layers finds the problem quickly:

| Symptom | Likely layer | Tool to check |
| --- | --- | --- |
| No link light, Wi-Fi not connected | L1 / L2 | Cable, Wi-Fi status |
| Cannot reach the IP at all | L3 | `ping`, `traceroute`, routing tables |
| IP reachable but port closed or timing out | L4 | `nc -zv host 443`, firewall/security-group rules |
| Certificate errors | L6 | `openssl s_client -connect host:443` |
| 404, 500, wrong response | L7 | `curl -v`, application logs |

A classic real case: the app cannot connect to the database. `ping` works (L3 is fine), but `nc -zv db.internal 5432` times out — so the problem is at L4, most likely a security group not allowing port 5432 from the app's subnet.

### Where protocols you will design with live

- **HTTP, gRPC, WebSocket, GraphQL** — L7. Covered in Module 6.
- **TLS and mTLS** — L6 in OSI terms (often called "between L4 and L7"). Covered in Module 8.
- **QUIC / HTTP/3** — runs over UDP at L4 and builds reliability and encryption itself.
- **CDNs and API gateways** — L7 services that understand requests.

## Common mistakes

- **Thinking the internet runs OSI protocols.** It runs TCP/IP; OSI is the vocabulary.
- **Mixing up MAC and IP addresses.** MAC addresses change at every hop; IP addresses stay end to end (apart from NAT).
- **Assuming an L4 balancer can route by URL.** It cannot see the URL — only addresses and ports.
- **Ignoring header overhead and MTU.** Huge numbers of tiny messages waste bandwidth on headers; packets larger than the path MTU get fragmented or dropped.
- **Debugging from the top down only.** Checking application code for an hour when a firewall rule (L4) is the real cause is a very common waste of time.

## Interview questions to practise

**1. Name the seven OSI layers and give one protocol or device at each.**
Physical (fibre, radio), Data link (Ethernet, switches, MAC), Network (IP, routers), Transport (TCP, UDP), Session (session setup and resumption), Presentation (TLS, JSON, gzip), Application (HTTP, DNS, SMTP).

**2. What is the difference between an L4 and an L7 load balancer? When would you use each?**
An L4 balancer forwards connections using only addresses and ports — very fast and protocol-agnostic, ideal for databases or raw TCP/UDP. An L7 balancer understands the application protocol (usually HTTP), so it can route by path or header, terminate TLS, add authentication or caching — ideal for web APIs and microservices, at a higher CPU cost.

**3. What is encapsulation?**
As data goes down the stack, each layer wraps the data from the layer above with its own header — HTTP inside TCP, TCP inside IP, IP inside an Ethernet frame. The receiver removes the headers in reverse order.

**4. Why do MAC addresses change hop by hop but IP addresses do not?**
MAC addresses identify devices on one local link; each router creates a new frame for the next link. IP addresses identify the final source and destination across networks, so routers keep them (except where NAT deliberately rewrites them).

**5. An app can ping its database server but cannot connect to it. Where do you look?**
L3 works, so check L4: is the database listening on the expected port and interface, and do security groups, firewalls or network ACLs allow that port from the app's address? `nc -zv host port` confirms quickly.

## Key takeaways

- The OSI model splits networking into seven layers: Physical, Data link, Network, Transport, Session, Presentation, Application.
- Each layer adds a header on the way down (encapsulation) and removes it on the way up.
- The internet actually runs the four-layer TCP/IP model, but engineers use OSI numbers as names.
- L3 = IP and routing, L4 = TCP/UDP and ports, L7 = HTTP and the request itself — the L4 vs L7 distinction decides how load balancers, firewalls and proxies can behave.
- Debug networks by walking up the layers: link, reachability, port, TLS, then the application.

**Next:** the transport layer decides whether data arrives reliably or fast. Continue with [TCP and UDP](/notes/system-design/tcp-and-udp/).
