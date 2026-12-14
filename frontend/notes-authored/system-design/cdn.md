---
title: Content Delivery Network (CDN)
description: How CDNs serve images, video and web pages from servers near every user — edge locations, pull vs push, cache keys and purging, origin shields, security, video delivery and the bandwidth maths.
---

## The idea in one sentence

**A CDN is a worldwide network of servers that keep copies of your content close to your users, so that images, videos, scripts and even whole pages load from a nearby city instead of from your faraway data centre.**

The speed of light is a hard limit. A request from Chennai to a server in Virginia, USA, needs over 200 ms just for the round trip, before any work is done. No amount of server tuning fixes distance. A CDN fixes it by **moving the content to where the users are**.

## A real-life picture: warehouses near every city

An online shop based in Delhi could ship every order from Delhi. Customers in Kerala would wait a week. Instead, the shop keeps popular items in **local warehouses** in every region. A customer's order is shipped from the nearest warehouse, often the same day. Only rare items come from the main Delhi warehouse — and once a local warehouse has sent one, it keeps a few in stock for the next customer.

| Shop | CDN |
| --- | --- |
| Main warehouse in Delhi | Your **origin** server or storage bucket |
| Local warehouses | **Edge servers / points of presence (PoPs)** |
| Item in local stock | **Cache hit** at the edge |
| Fetching from Delhi for the first time | **Cache miss** → fetch from origin |
| Clearing out an old product version | **Purge / invalidation** |

## How a CDN request works

```text
User in Pune
   │ 1. DNS: cdn.example.com → address of the nearest edge (via geo DNS or anycast)
   ▼
Edge PoP in Mumbai ──── 2. Cache hit? → respond immediately (a few ms away from the user)
   │ 3. Cache miss
   ▼
(Optional) Origin shield / regional cache ── hit? → respond to the edge
   │ 4. Miss
   ▼
Origin (your servers or object storage, e.g. an S3 bucket)
   │ 5. Response with caching headers
   ▼
Edge stores a copy (respecting Cache-Control / TTL) and serves the user
```

1. **Routing to the nearest edge.** The CDN uses DNS or [anycast](/notes/system-design/dns/) to send each user to a nearby, healthy edge location. Large CDNs run hundreds of locations worldwide.
2. **Edge cache.** If the edge has a fresh copy, it answers immediately.
3. **Miss.** The edge fetches the content from the next layer — often a regional "shield" cache, otherwise your origin.
4. **Store and serve.** The edge keeps the response for as long as your caching headers allow, so the next nearby user gets a hit.

## Pull vs push CDNs

| | Pull CDN | Push CDN |
| --- | --- | --- |
| How content gets to the edge | Edges fetch from your origin on the first request | You upload content to the CDN ahead of time |
| Effort | Almost none — point the CDN at your origin | You manage uploads and updates |
| First request | A miss, slower | Already there |
| Best for | Websites, APIs, frequently changing content | Large files known in advance: software releases, video libraries, game patches |

Most websites use **pull** CDNs. Many video platforms combine both.

## What to put behind a CDN

| Content | Typical caching |
| --- | --- |
| Images, fonts, CSS, JavaScript | Long TTLs (up to a year) with **versioned file names** (`app.3f9a2c.js`) |
| Video and audio segments | Long TTLs; streams are cut into small segments that cache perfectly |
| Software downloads, PDFs | Long TTLs |
| Public HTML pages, blog posts, product pages | Short-to-medium TTLs (seconds to minutes), purge on update |
| Public API responses (e.g. a product catalogue) | Short TTLs, sometimes seconds — even 5 s of caching absorbs huge spikes |
| Personalised pages, account data, carts | **Not cached** at the edge (or only static parts) |

A well-configured site often serves **80–95% of all bytes** from the CDN, so the origin handles only a small fraction of traffic.

## Cache keys: what makes two requests "the same"

The CDN decides whether it already has a response using a **cache key** — by default usually the host, path and query string.

- `/products?id=7&utm_source=ad` and `/products?id=7` may be cached separately, wasting the cache. Configure the CDN to **ignore tracking parameters**.
- A response that differs by **language, device or login state** must include that in the key (via headers such as `Vary`) — or must not be cached at all.
- **Cookies** often make CDNs skip caching entirely. Serve static assets from a cookie-free path or domain.

Getting the cache key wrong in one direction wastes the cache; in the other direction it **serves one user's content to another** — a serious privacy incident. Be conservative with anything personalised.

## Invalidation and versioning

When content changes, the old copy may still sit in hundreds of edge locations.

1. **Versioned file names (best).** Build tools put a content hash in the name: `logo.4d2f1a.png`. A change produces a new name, so there is nothing to invalidate — the new HTML simply points to the new file. Old files expire on their own.
2. **Purge / invalidation API.** Tell the CDN "remove `/blog/post-7`" (or a tag or prefix). Purges usually take effect across the network within seconds to a few minutes. Use for HTML and content without versioned names.
3. **Short TTLs** for content that changes often, such as a homepage or a news feed.
4. **Stale-while-revalidate:** serve the slightly old copy while fetching a fresh one in the background, so users never wait for a refresh.

## Origin shield: protecting your origin

With hundreds of edge locations, a popular new file could cause hundreds of separate cache misses — hundreds of requests to your origin at once. An **origin shield** (or tiered cache) adds a middle layer: edges ask a regional shield first, and only the shield asks the origin. This raises the overall hit ratio and protects the origin from stampedes.

## Benefits beyond speed

- **Lower latency** — content is served from milliseconds away.
- **Origin offload** — far fewer requests and bytes reach your servers, so you need fewer of them.
- **Lower bandwidth bills** — CDN bandwidth is often cheaper than cloud egress from your own servers, and much less leaves the origin.
- **DDoS absorption** — the CDN's enormous network soaks up attack traffic before it reaches you.
- **TLS at the edge** — the TLS handshake happens close to the user, so it costs a short round trip; the CDN keeps warm, reused connections back to your origin.
- **Faster dynamic content too** — even uncacheable API requests benefit, because the long-distance part of the journey uses the CDN's optimised, already-open connections.
- **Security features** — web application firewall, bot management, rate limiting at the edge.

## Edge computing

Modern CDNs can run small pieces of code at the edge (Cloudflare Workers, CloudFront Functions, Fastly Compute, and others). Typical uses: redirects, A/B test assignment, adding security headers, authentication checks on signed tokens, image resizing, and assembling pages from cached fragments — all without a round trip to the origin.

## Video delivery: the CDN's biggest job

Streaming services split each video into small **segments** (a few seconds each), encoded at several qualities (for example 240p to 4K). A **manifest** file lists the segments (formats: HLS and MPEG-DASH). The player downloads segments one by one and switches quality as network speed changes (**adaptive bitrate streaming**).

Segments are perfect for CDNs: they never change once created, and popular videos are watched by thousands of nearby users. Very large video platforms even place CDN servers **inside internet providers' networks** so that streams barely travel at all. You will design this in the video streaming case study (Module 9).

## Security essentials

- **Lock down the origin.** Only the CDN should be able to reach your storage bucket or origin servers (origin access control, IP allow-lists, or a secret header), otherwise attackers bypass the CDN and its protections.
- **Signed URLs / signed cookies** for private content — for example paid course videos — so links expire and cannot be shared freely.
- **Never cache responses with `Set-Cookie` or personal data** unless you know exactly what you are doing.
- **HTTPS everywhere**, including between the CDN and the origin.

## A worked example: does a CDN matter for us?

A course platform serves **2 million video views a day**; the average viewer watches **200 MB**.

1. Daily data: 2,000,000 × 200 MB = **400 TB per day**, about 12 PB per month.
2. Average bandwidth: 400 TB ÷ 86,400 s ≈ 4.6 GB/s ≈ **37 Gbps**, with evening peaks perhaps 2–3× higher (around 100 Gbps).
3. Serving that from a handful of origin servers is impossible — and cloud egress for 12 PB a month would be extremely expensive.
4. With a CDN at a 95% hit ratio, the origin serves only 5% — about 20 TB a day — and users get video from their own city.

The arithmetic makes the decision for you: video at this scale **requires** a CDN.

## Measuring a CDN

- **Cache hit ratio** (by requests) and **byte hit ratio** (by data volume).
- **Origin offload** — the share of traffic never reaching the origin.
- **Time to first byte** by region.
- **Error rates** at the edge versus at the origin (to tell CDN problems from origin problems).
- Response headers like `x-cache: HIT` / `MISS` or `cf-cache-status` show what happened to any single request (you used them in the [Module 1 lab](/notes/system-design/lab-trace-a-web-request/)).

## Common mistakes

- **Caching personalised responses**, leaking one user's data to others.
- **Query strings and cookies** fragmenting the cache, giving a low hit ratio.
- **No versioned file names**, forcing frequent, slow global purges.
- **An unprotected origin** that attackers reach directly.
- **Long TTLs on HTML** without a purge process, so fixes take hours to appear.
- **Forgetting the CDN in incident debugging** — "the site is down" may be an edge problem, or the edge may be hiding an origin problem by serving stale content.

## Interview questions to practise

**1. How does a CDN reduce latency?**
It serves content from edge servers close to users, cutting round-trip distance; it terminates TLS near the user; and for uncached requests it uses warm, optimised connections back to the origin. Users are routed to the nearest healthy edge via geo DNS or anycast.

**2. Pull vs push CDN — when would you choose each?**
Pull: the edge fetches from the origin on first request; easy and ideal for websites and frequently changing content. Push: you upload content in advance; good for large, known files like video libraries or software releases where you want them ready before demand arrives.

**3. How do you update a cached file across the whole CDN?**
Prefer versioned file names (a content hash in the name), so a change is a new URL and nothing needs invalidating. Otherwise, purge by path, prefix or tag via the CDN's API, and use appropriate TTLs and stale-while-revalidate.

**4. What is an origin shield?**
A middle caching layer between many edges and the origin. Edges fetch from the shield; only the shield fetches from the origin. It raises the effective hit ratio and protects the origin from many simultaneous misses.

**5. How would you serve paid course videos through a CDN securely?**
Store videos privately, allow only the CDN to read the origin, and give each enrolled user signed, short-lived URLs or cookies for the stream's manifest and segments. Combine with HTTPS, and optionally DRM for high-value content.

## Key takeaways

- A CDN copies content to edge locations near users, cutting latency and offloading the origin.
- Pull CDNs fetch on demand; push CDNs are pre-loaded.
- Cache keys and headers decide what is cached and for whom — be careful with anything personalised.
- Use versioned file names for assets, purges and short TTLs for pages, and an origin shield for protection.
- For video, images and global audiences, a CDN is not optional — the bandwidth maths demands it.

**Next:** we have used the words "available" and "scalable" many times. Time to define them precisely — [availability and scalability](/notes/system-design/availability-and-scalability/).
