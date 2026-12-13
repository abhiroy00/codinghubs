---
title: "Lab: Trace a Web Request"
description: A step-by-step hands-on lab that follows one real web request through DNS, TCP, TLS and HTTP with dig, curl, traceroute, openssl and Wireshark, and measures where the time goes.
---

## What you will do

In this lab you follow **one real request** — typing a website address and getting a page back — and observe every step you learnt in Module 1 with real tools:

1. Resolve the name with **DNS**.
2. See the **route** packets take across the internet.
3. Open a **TCP** connection and watch the handshake.
4. Perform a **TLS** handshake and inspect the certificate.
5. Send an **HTTP** request and read the response.
6. **Measure** how long each step took, and explain the numbers.

By the end you will be able to answer the classic interview question — *"What happens when you type a URL and press Enter?"* — from your own measurements, not from memory.

## What you need

- A terminal on Linux or macOS (on Windows, use WSL, or Git Bash for most commands).
- Tools: `dig` (package `dnsutils` or `bind-utils`), `curl`, `traceroute` (`tracert` on Windows), `openssl`, and optionally `tcpdump` or **Wireshark**.
- Any public HTTPS website. The examples use `example.com`; repeat the lab with a site hosted far away and one hosted in India, and compare.

Install on Ubuntu/Debian:

```bash
$ sudo apt update && sudo apt install -y dnsutils curl traceroute openssl tcpdump
```

## Step 1 — Resolve the name (DNS)

Ask for the IPv4 address:

```bash
$ dig example.com A +noall +answer +stats
```

Note three things in the output:

- The **answer** — one or more IP addresses.
- The **TTL** — how many more seconds resolvers may cache it.
- The **query time** at the bottom, for example `Query time: 38 msec`.

Run the same command again immediately. The query time should drop to a few milliseconds and the TTL should be smaller: you are now hitting your resolver's **cache**.

Now walk the hierarchy yourself, without any cache:

```bash
$ dig +trace example.com
```

You will see the root servers (`.`), then the TLD servers (`com.`), then the domain's authoritative name servers, and finally the A record — exactly the chain described in the [DNS](/notes/system-design/dns/) note.

Finally, check whether the site is reachable over IPv6:

```bash
$ dig example.com AAAA +short
```

**Record in your notes:** the IP address(es), the TTL, the uncached query time and the cached query time.

## Step 2 — See the route (layer 3)

```bash
$ traceroute -n example.com          # Windows: tracert -d example.com
```

Each line is one **router hop**, with three round-trip measurements. Look for:

- The first hop: your home or office router (a private address like `192.168.1.1`).
- Your internet provider's network.
- A big jump in time when packets cross an ocean (for example from ~30 ms to ~150 ms or more).
- Some hops show `* * *` — those routers simply do not reply to traceroute probes; it does not mean the path is broken.

**Record:** the number of hops, and the round-trip time to the destination. This RTT is the unit you will use to explain every later measurement.

## Step 3 — Open a TCP connection

Check that the server accepts connections on port 443:

```bash
$ nc -zv example.com 443
```

`succeeded` / `open` means the TCP three-way handshake completed. To actually **see** the handshake, capture packets in a second terminal while you make a request:

```bash
# Terminal 1 (Linux; replace eth0/wlan0 with your interface from `ip addr`)
$ sudo tcpdump -n -i any host example.com and port 443

# Terminal 2
$ curl -s -o /dev/null https://example.com
```

In the capture, the first three lines are the handshake: `[S]` (SYN), `[S.]` (SYN-ACK), `[.]` (ACK). Then come the TLS and HTTP data packets, and finally `[F.]` (FIN) packets closing the connection. If you prefer a graphical view, open **Wireshark**, start a capture, apply the display filter `tcp.port == 443`, and look at the same packets with every header field decoded — a perfect picture of the [OSI model](/notes/system-design/osi-model/) layers.

## Step 4 — Inspect the TLS handshake and certificate

```bash
$ openssl s_client -connect example.com:443 -servername example.com </dev/null 2>/dev/null \
    | openssl x509 -noout -subject -issuer -dates
```

You will see:

- **subject** — which domain the certificate is for.
- **issuer** — the certificate authority that signed it.
- **notBefore / notAfter** — its validity period. Expired certificates are a very common cause of real outages.

To see the protocol version and cipher that were negotiated:

```bash
$ openssl s_client -connect example.com:443 -servername example.com </dev/null 2>/dev/null | grep -E "Protocol|Cipher"
```

Most modern sites negotiate **TLSv1.3**. The `-servername` option sends SNI (Server Name Indication), which tells a server hosting many sites on one IP which certificate to present — the same mechanism that lets one load balancer serve hundreds of domains.

## Step 5 — Send the HTTP request and read the response

```bash
$ curl -sv -o /dev/null https://example.com 2>&1 | grep -E "^\* (Connected|SSL connection|ALPN)|^> |^< "
```

Lines starting with `>` are what your client **sent**, lines starting with `<` are what the server **returned**. Look at:

- The request line: `GET / HTTP/2` (or `HTTP/1.1`) and the `Host` header.
- The **status code**: `200` means success; try `curl -sI http://example.com` to see a `301` redirect from HTTP to HTTPS.
- Response headers such as `content-type`, `cache-control`, `age` and headers that name a CDN (for example `x-cache: HIT`, `cf-cache-status`, `server`). These tell you whether a **reverse proxy or CDN** answered (see [Proxies](/notes/system-design/proxies/)).

## Step 6 — Measure where the time goes

`curl` can report the timing of each phase:

```bash
$ curl -s -o /dev/null -w "dns:      %{time_namelookup}s\ntcp:      %{time_connect}s\ntls:      %{time_appconnect}s\nfirst-byte:%{time_starttransfer}s\ntotal:    %{time_total}s\n" https://example.com
```

Each value is **cumulative** (time since the start). Example output and how to read it:

| Phase | Cumulative | Duration of this phase | Explanation |
| --- | --- | --- | --- |
| DNS lookup | 0.040 s | 40 ms | Resolver lookup (much less when cached) |
| TCP connect | 0.190 s | 150 ms | One round trip: SYN → SYN-ACK |
| TLS handshake | 0.345 s | 155 ms | One more round trip with TLS 1.3 |
| First byte | 0.505 s | 160 ms | Request sent, server processed it, first byte returned |
| Total | 0.510 s | 5 ms | Rest of the (small) page downloaded |

Compare the durations with the RTT you measured in Step 2. With a 150 ms RTT, you should see roughly **one RTT each** for TCP, TLS and the request — exactly the "three round trips for a brand-new connection" from the [TCP and UDP](/notes/system-design/tcp-and-udp/) note.

### Experiment: connection reuse

curl can send two requests over one connection:

```bash
$ curl -s -o /dev/null -o /dev/null -w "%{time_connect} %{time_appconnect} %{time_total}\n" https://example.com https://example.com
```

The second request reports (near) zero connect and TLS time — the connection was reused. That single line demonstrates why keep-alive and connection pools matter.

### Experiment: near vs far

Repeat Step 6 against a site served from a data centre or CDN near you, and one served only from another continent. The DNS, TCP and TLS phases shrink dramatically for the nearby one — the case for CDNs and multi-region deployments, measured by you.

## Putting it together: the answer to "what happens when you type a URL?"

Write your own answer using your measurements. A strong answer covers, in order:

1. The browser parses the URL (scheme `https`, host, path) and checks HSTS to force HTTPS.
2. **DNS:** browser cache → OS cache → recursive resolver → root → TLD → authoritative; the IP is cached for the TTL.
3. **TCP:** three-way handshake to the IP on port 443 (one RTT).
4. **TLS:** certificate check (domain, chain, expiry), key agreement, encryption (one RTT in TLS 1.3); ALPN picks HTTP/2 or HTTP/1.1.
5. **HTTP:** the request travels through CDN edges, load balancers and reverse proxies to an application server, which may read a cache or database and returns a response.
6. **Rendering:** the browser parses HTML and fetches CSS, JavaScript and images — reusing the open connection where possible, mostly from a CDN.
7. **Measured:** "On my network, DNS took X ms, TCP Y ms, TLS Z ms, first byte W ms; a reused connection removed the TCP and TLS cost."

## Lab report checklist

Submit or keep these in your notes:

- DNS: IP addresses, TTL, cached vs uncached query time, the `+trace` chain.
- Route: number of hops and the RTT to the server.
- TCP: a screenshot or copy of the SYN, SYN-ACK, ACK lines.
- TLS: certificate subject, issuer, expiry date and protocol version.
- HTTP: status codes for `http://` and `https://`, and any CDN/cache headers.
- Timing table for one near and one far site, with each phase explained in round trips.
- Your written answer to "what happens when you type a URL?"

## Extension challenges

1. Compare `curl --http1.1` and `curl --http2` timings for a page, and explain any difference.
2. If your curl supports it, try `curl --http3` against a site that offers HTTP/3, and compare the connection setup time.
3. Run a tiny Python HTTP server locally (`python3 -m http.server 8000`) and capture its traffic on the loopback interface with Wireshark — no TLS, so you can read the HTTP request in plain text.
4. Put Nginx in front of that server as a reverse proxy (using the configuration from the [Proxies](/notes/system-design/proxies/) note) and find the `X-Forwarded-For` header in the app's request.

## Key takeaways

- One page load involves DNS, a TCP handshake, a TLS handshake and an HTTP exchange — each one or more round trips.
- Measuring with `dig`, `traceroute`, `openssl` and `curl -w` turns theory into numbers you can reason about.
- Round-trip time is the unit of web latency: caching DNS, reusing connections, TLS 1.3 and serving users from nearby locations all work by removing or shortening round trips.

**Next module:** with the network understood, Module 2 introduces the building blocks that keep systems fast under load, starting with [load balancing](/notes/system-design/load-balancing/).
