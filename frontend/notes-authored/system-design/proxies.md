---
title: Proxies
description: Forward and reverse proxies explained simply — what sits between users and servers, what each kind does (TLS, caching, routing, security), and how Nginx, API gateways and sidecars fit in.
---

## The idea in one sentence

**A proxy is a middleman that receives a request, does something useful with it, and passes it on — a forward proxy acts on behalf of users, and a reverse proxy acts on behalf of servers.**

Almost no large website lets your browser talk directly to the machine that runs its code. Between you and that machine sit several proxies: a CDN edge, a load balancer, maybe an API gateway and a web server like Nginx. Understanding proxies explains a large part of every real architecture diagram.

## A real-life picture

- **Forward proxy — a personal assistant.** A busy manager asks an assistant to make phone calls for her. The people she calls talk to the assistant, not to her directly. The assistant can also refuse calls ("you are not allowed to call that number") and keep a log of every call. The assistant works **for the caller**.
- **Reverse proxy — a hotel reception desk.** Guests do not walk into the kitchen, laundry or manager's office. They talk to reception, which forwards each request to the right department, hides how the hotel works inside, checks who is allowed where, and can answer common questions itself ("breakfast is at 7"). Reception works **for the hotel**.

The difference is simply **whose side the middleman is on**.

## Forward proxies

```text
 [ Users inside a company ] ──► [ Forward proxy ] ──► Internet ──► any website
```

The client knows about the proxy and sends its requests through it (configured in the browser, the OS, or automatically on a corporate network). The websites see the proxy's address, not the user's.

What forward proxies are used for:

| Use | What happens |
| --- | --- |
| Access control | A company or school blocks certain sites and allows others. |
| Monitoring and compliance | Every outgoing request is logged for security audits. |
| Caching | Many users downloading the same file or update get it from the proxy's cache, saving bandwidth. |
| Privacy | The destination sees the proxy's IP, not the user's (VPNs and anonymising proxies rely on this). |
| Controlled outbound access | Servers in a private network may reach only approved external APIs through an egress proxy. |

The last use matters in system design: production servers usually should **not** have open internet access. An **egress proxy** or NAT gateway with an allow-list lets them call, say, a payment provider's API, and nothing else — limiting the damage if a server is ever compromised.

## Reverse proxies

```text
                                    ┌──► App server 1
 Users ──► Internet ──► [ Reverse proxy ] ──┼──► App server 2
                                    └──► Static files / other services
```

Clients do **not** know a reverse proxy is there; to them it *is* the website. It receives every request and decides what to do with it. This is the type you will use constantly in system design. Nginx, HAProxy, Envoy, Traefik, Caddy, cloud load balancers, CDNs and API gateways are all reverse proxies.

### What a reverse proxy can do

1. **Load balancing.** Spread requests across many app servers and stop sending to unhealthy ones. (Covered fully in the load-balancing note of Module 2.)
2. **TLS termination.** Decrypt HTTPS once at the proxy, so app servers deal with plain HTTP inside the private network — one place to manage certificates. Where internal traffic must also be encrypted, the proxy re-encrypts (or you use mTLS, Module 8).
3. **Caching.** Store responses for popular, cacheable URLs and answer repeat requests without touching the app.
4. **Compression.** gzip or Brotli responses to save bandwidth.
5. **Serving static files.** Nginx serves images, CSS and JavaScript directly from disk far more efficiently than most application frameworks.
6. **Routing.** Send `/api/*` to the API service, `/images/*` to object storage, `/` to the web front end — the basis of path-based routing to microservices.
7. **Security.** Hide the internal servers' addresses, block bad requests, limit request size, add security headers, and act as a single, hardened entry point.
8. **Rate limiting.** Limit how many requests each client can make (Module 7).
9. **Buffering slow clients.** A user on a slow mobile network uploads or downloads slowly. The proxy absorbs that slowness, so expensive app-server workers are freed in milliseconds instead of being tied up for seconds.
10. **Observability.** Access logs and metrics for every request, in one place.

### A minimal Nginx reverse proxy

```nginx
upstream app_servers {
    server 10.0.2.11:8000;
    server 10.0.2.12:8000;
    server 10.0.2.13:8000;
    keepalive 32;                       # reuse connections to the app servers
}

server {
    listen 443 ssl http2;
    server_name example.com;
    ssl_certificate     /etc/ssl/example.com.crt;
    ssl_certificate_key /etc/ssl/example.com.key;

    gzip on;
    client_max_body_size 10m;           # reject huge uploads early

    location /static/ {
        root /var/www;                  # Nginx serves files itself
        expires 30d;
    }

    location / {
        proxy_pass http://app_servers;  # forward everything else
        proxy_http_version 1.1;
        proxy_set_header Connection "";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 30s;
    }
}
```

In about twenty lines, this gives you HTTPS, HTTP/2, compression, static files, load balancing across three servers, connection reuse, a size limit and a timeout.

## Forward vs reverse proxy

| | Forward proxy | Reverse proxy |
| --- | --- | --- |
| Works on behalf of | Clients | Servers |
| Who knows it exists | The client (configured to use it) | Usually nobody outside — it looks like the server |
| Hides | The client's identity from servers | The servers' structure and addresses from clients |
| Sits | At the edge of the client's network | In front of the servers |
| Typical uses | Content filtering, outbound logging, caching downloads, controlled egress | Load balancing, TLS termination, caching, routing, WAF, rate limiting |
| Examples | Squid, corporate web gateways, VPN services | Nginx, HAProxy, Envoy, cloud load balancers, CDNs, API gateways |

## Headers that carry the truth through proxies

When a reverse proxy forwards a request, the app server sees the **proxy** as the client. Standard headers carry the original information:

| Header | Carries |
| --- | --- |
| `X-Forwarded-For` | The chain of client IPs: original client first, then each proxy |
| `X-Forwarded-Proto` | Whether the original request was `http` or `https` |
| `X-Forwarded-Host` / `Host` | The hostname the user asked for |
| `Forwarded` | The standardised version of all of the above (RFC 7239) |
| `X-Request-Id` | A unique ID added at the edge, passed along so one request can be traced through every service |

Two rules make these headers safe:

1. **Only trust them from your own proxies.** A client can send a fake `X-Forwarded-For: 1.2.3.4`. Configure the app (for example Django's or Express's "trusted proxy" setting) to read the address added by your known proxy hops only.
2. **Generate redirects from `X-Forwarded-Proto`.** Otherwise an app behind a TLS-terminating proxy thinks every request is plain HTTP and can create redirect loops or insecure links.

## Proxies you will meet in modern architectures

Many components in this course are specialised reverse proxies:

- **Load balancer** — a reverse proxy focused on spreading traffic (Module 2).
- **CDN** — a worldwide network of caching reverse proxies close to users (Module 2).
- **API gateway** — a reverse proxy for APIs with authentication, rate limits, request transformation and per-client keys (Module 6).
- **Web application firewall (WAF)** — a reverse proxy that inspects requests for attacks.
- **Sidecar proxy / service mesh** — in microservices, a small proxy such as Envoy runs next to every service instance and handles retries, timeouts, mTLS and metrics for all traffic in and out of it (Modules 7 and 8).
- **AI gateway** — a proxy in front of LLM providers that routes between models, caches answers and tracks token costs (Module 12).

A typical request path in a large system:

```text
User ─► DNS ─► CDN edge (reverse proxy) ─► Cloud load balancer (L4/L7) ─► API gateway
      ─► Nginx / sidecar ─► Application service ─► (egress proxy) ─► third-party API
```

## The costs of proxies

Every proxy is useful, but every proxy also:

- **Adds latency** — usually under a millisecond inside a data centre, but it adds up across several hops.
- **Can become a single point of failure** — run proxies in pairs or fleets behind health checks.
- **Must be sized for peak traffic** — the edge proxy sees *all* requests.
- **Adds configuration that can be wrong** — a bad timeout or a missing header at the proxy can break the whole site. Keep proxy configuration in version control and test it.
- **Needs consistent timeouts** — if the proxy's timeout is shorter than the app's, users see errors while the app keeps working on abandoned requests; set timeouts deliberately at every hop, getting slightly shorter as you go inward.

## Common mistakes

- **Trusting client-supplied `X-Forwarded-For`** for rate limits or security decisions.
- **Forgetting `X-Forwarded-Proto`**, causing redirect loops behind TLS termination.
- **Default body-size limits** that silently reject file uploads (Nginx's default `client_max_body_size` is 1 MB).
- **A single proxy instance** in front of a highly available app fleet — the proxy becomes the weakest link.
- **Caching personalised responses** at a proxy, leaking one user's page to another. Only cache responses that are truly public, and respect `Cache-Control: private`.
- **No connection reuse** between proxy and app, paying a TCP handshake per request inside your own network.

## Interview questions to practise

**1. What is the difference between a forward and a reverse proxy?**
A forward proxy acts for clients: clients send requests through it, and it can filter, log, cache and hide the client's identity. A reverse proxy acts for servers: clients send requests to it thinking it is the server, and it routes, load-balances, terminates TLS, caches and protects the servers behind it.

**2. Why put Nginx in front of an application server?**
To terminate TLS, serve static files efficiently, compress responses, buffer slow clients so app workers are freed quickly, enforce limits and timeouts, load-balance across app instances, and provide one hardened, observable entry point.

**3. How does an app behind a reverse proxy learn the real client IP, and what is the risk?**
From headers added by the proxy, such as `X-Forwarded-For` or `Forwarded`, or via the PROXY protocol. The risk is spoofing: clients can send these headers themselves, so the app must only trust values added by its own known proxies.

**4. Is a load balancer a proxy? Is a CDN?**
Yes to both. A load balancer is a reverse proxy specialised in distributing traffic and checking health. A CDN is a globally distributed set of caching reverse proxies that serve content from locations close to users.

**5. How would you prevent production servers from reaching arbitrary internet addresses while still letting them call a payment API?**
Place them in private subnets without public addresses and route outbound traffic through an egress proxy or firewall with an allow-list of approved destinations (or a NAT gateway combined with egress firewall rules). Log outbound requests for auditing.

## Key takeaways

- A proxy is a middleman; forward proxies serve clients, reverse proxies serve servers.
- Reverse proxies provide load balancing, TLS termination, caching, compression, routing, security and rate limiting in one place.
- Load balancers, CDNs, API gateways, WAFs, sidecars and AI gateways are all specialised reverse proxies.
- Pass the real client details with `X-Forwarded-*` headers, and trust them only from your own proxies.
- Every proxy adds a hop: keep proxies redundant, sized for peak load, with deliberate timeouts and connection reuse.

**Next:** put Module 1 together in the [hands-on lab](/notes/system-design/lab-trace-a-web-request/) — trace a real web request through DNS, TCP, TLS and HTTP.
