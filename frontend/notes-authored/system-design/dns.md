---
title: Domain Name System (DNS)
description: How the internet's phonebook turns names into IP addresses — the resolver chain, record types, TTL and caching, and how DNS is used for load balancing, failover and migrations.
---

## The idea in one sentence

**DNS is the internet's phonebook: it turns names that people can remember, like `codinghubs.in`, into the IP addresses that computers need, like `13.236.145.34`.**

Without DNS, you would have to remember the numeric address of every website, and a company could never move its servers without telling every user a new number. DNS adds a layer of indirection: the name stays the same while the address behind it can change.

## A real-life picture: asking for directions

You want to visit "Sharma Sweets" in a city you do not know.

1. You ask a **local helper** at the bus stand (your *resolver*). If they already know, they tell you immediately.
2. If not, the helper asks the **city information desk** (the *root*): "Where is Sharma Sweets?" The desk does not know every shop, but says: "Ask the Food Market office."
3. The helper asks the **Food Market office** (the *TLD* server): "Ask the Sharma family's own office."
4. The **Sharma office** (the *authoritative* server) gives the exact address.
5. The helper tells you the address, and **remembers it for a while** (*caching*), so the next person who asks gets an instant answer.

That is almost exactly how DNS resolution works.

## The DNS hierarchy

Names are read **from right to left**, from the most general part to the most specific:

```text
              www . codinghubs . in .
               │        │        │  └── root  (the invisible final dot)
               │        │        └───── top-level domain (TLD): .in
               │        └────────────── second-level domain: codinghubs
               └─────────────────────── subdomain / host: www
```

| Level | Who runs it | What it knows |
| --- | --- | --- |
| Root servers | 13 named root server identities (a.root-servers.net to m.root-servers.net), each served by many machines worldwide via anycast | Which servers are responsible for each TLD (.com, .in, .org…) |
| TLD servers | Registries such as Verisign (.com) or NIXI (.in) | Which name servers are authoritative for each domain under that TLD |
| Authoritative name servers | Your DNS provider (Route 53, Cloudflare, your registrar…) | The actual records for your domain: addresses, mail servers, etc. |

No single server holds the whole internet's phonebook. Each level only knows who to ask next. That **delegation** is what lets DNS scale to hundreds of millions of domains.

## How a lookup works, step by step

When your browser needs the address of `www.example.com`:

```text
Browser ──► OS cache ──► Recursive resolver (your ISP, 8.8.8.8, 1.1.1.1 ...)
                               │
                               ├─1─► Root server:  "who handles .com?"        → "ask a.gtld-servers.net"
                               ├─2─► .com TLD:     "who handles example.com?" → "ask ns1.example-dns.com"
                               ├─3─► Authoritative: "A record for www.example.com?" → "93.184.216.34, TTL 3600"
                               │
Browser ◄────────────── answer (cached at each step for the TTL)
```

1. **Browser cache and operating-system cache.** If the name was looked up recently, the answer is already there. No network needed.
2. **Recursive resolver.** Your device asks a resolver — usually your internet provider's, or a public one such as Google (8.8.8.8) or Cloudflare (1.1.1.1). The resolver does the hard work on your behalf (that is why it is called *recursive*).
3. **Root → TLD → authoritative.** If the resolver has nothing cached, it walks down the hierarchy. In practice the resolver almost always has the root and TLD answers cached already, so most real lookups only ask the authoritative server.
4. **Answer and caching.** The resolver returns the address to you and caches it for the record's **TTL**.

A full uncached lookup might take 50–200 ms. A cached lookup at the resolver takes a few milliseconds, and an OS-cached one takes almost nothing. That is why caching is the heart of DNS.

## Record types you need to know

| Record | Purpose | Example |
| --- | --- | --- |
| **A** | Name → IPv4 address | `api.example.com → 203.0.113.10` |
| **AAAA** | Name → IPv6 address | `api.example.com → 2001:db8::10` |
| **CNAME** | Name → another name (an alias) | `www.example.com → example.netlify.app` |
| **MX** | Mail servers for the domain, with priorities | `example.com → 10 mail1.example.com` |
| **TXT** | Free text — used for verification and email security (SPF, DKIM, DMARC) | `"v=spf1 include:_spf.google.com ~all"` |
| **NS** | Which name servers are authoritative for a zone | `example.com → ns1.provider.com` |
| **SOA** | Administrative information about the zone (primary server, serial, timers) | One per zone |
| **CAA** | Which certificate authorities may issue certificates for the domain | `0 issue "letsencrypt.org"` |
| **SRV** | Host and port of a service | `_sip._tcp.example.com → 10 60 5060 sip.example.com` |
| **PTR** | IP address → name (reverse lookup) | `10.113.0.203.in-addr.arpa → api.example.com` |

### CNAME rules worth remembering

- A CNAME points to **another name**, never directly to an IP.
- A name that has a CNAME **cannot have any other record** with the same name.
- Therefore the **zone apex** (the bare domain `example.com`, which must have NS and SOA records) cannot be a CNAME. Providers solve this with special record types — called ALIAS, ANAME, or "CNAME flattening" — which let `example.com` point at a load balancer or CDN name and return its addresses.
- Every CNAME adds a step to resolution. Chains of CNAMEs add latency.

## TTL: the most important DNS setting

Every record has a **TTL (time to live)** in seconds. It tells resolvers how long they may cache the answer.

| TTL | Benefit | Cost |
| --- | --- | --- |
| Long (e.g. 86,400 s = 1 day) | Fewer lookups, faster for users, less load on your DNS | A change takes up to a day to reach everyone |
| Short (e.g. 60 s) | Changes and failovers take effect within about a minute | More lookups, slightly slower first requests, higher DNS bills |

There is no single right value. Typical choices: 300 s (5 minutes) for records you might need to change in an emergency, longer for stable records like MX.

### A safe migration using TTL

You are moving your API to a new load balancer.

1. **Days before:** lower the record's TTL from 86,400 s to 60 s. Wait at least the **old** TTL (one day), so every cache has picked up the short TTL.
2. **Switch:** change the record to the new address. Within about a minute, nearly all users follow.
3. **Keep the old servers running** for a while — some badly behaved clients and resolvers ignore TTLs.
4. **After it is stable:** raise the TTL again.

People say DNS changes "take 48 hours to propagate". DNS does not actually propagate — the old answer simply lives in caches until its TTL expires. Plan TTLs and you control how long that takes.

## DNS in system design

DNS is far more than a phonebook. It is often the very first routing decision in your architecture.

### 1. Load balancing with DNS

- **Round-robin DNS:** publish several A records; resolvers and clients spread across them. Simple, but DNS does not know whether a server is healthy or overloaded, and caching makes the spread uneven.
- **Weighted routing:** send, say, 90% of answers to the current version and 10% to a new one — a simple canary release.
- **Latency-based or geo routing:** answer users in India with the Mumbai region's address and users in Europe with Frankfurt's. This is how global systems keep users close to servers.
- **Failover routing with health checks:** the DNS provider monitors your primary endpoint; if it fails, DNS starts answering with the standby. Recovery time = health-check detection time + the record's TTL.

Usually DNS points at **load balancers**, not individual servers. DNS chooses the region; the load balancer inside the region chooses the server.

### 2. Anycast

Large DNS providers and CDNs announce the **same IP address** from many locations. Internet routing delivers each user's packets to the nearest location. That is how public resolvers like 1.1.1.1 and the root servers answer quickly from anywhere, and how they absorb huge attacks.

### 3. CDNs plug in through DNS

To put a CDN in front of your site, you typically point `www.example.com` (CNAME) at a name the CDN gives you. The CDN's own DNS then answers with the address of the nearest edge server. More on this in the CDN note of Module 2.

### 4. Internal DNS and service discovery

Inside a private network, DNS names like `orders.internal` or Kubernetes names like `orders.default.svc.cluster.local` let services find each other without hard-coded IPs. When pods are replaced and their addresses change, the name stays the same. Service discovery is covered in Module 7.

### 5. Email and ownership verification

MX records route email; TXT records prove domain ownership to services like Google Search Console and carry SPF, DKIM and DMARC policies that stop others from sending email that pretends to come from your domain.

## When DNS goes wrong

DNS is a dependency of almost everything, so DNS failures cause dramatic outages.

- **Provider outage.** In October 2016, a huge DDoS attack on the DNS provider Dyn made many well-known sites unreachable for hours, even though their own servers were fine. Large companies now often use **two DNS providers** for critical domains.
- **Misconfiguration.** A wrong record or a deleted NS delegation can take an entire domain offline, and long TTLs then keep the mistake alive in caches.
- **Expired domain.** If the domain registration lapses, everything stops. Turn on auto-renew and registrar lock.
- **Spoofing and cache poisoning.** An attacker tricks a resolver into caching a false answer. **DNSSEC** adds signatures so resolvers can verify answers. **DNS over HTTPS (DoH)** and **DNS over TLS (DoT)** encrypt the traffic between your device and the resolver so others cannot read or tamper with it.
- **Client caching surprises.** Some runtimes cache DNS longer than the TTL. Long-running services with connection pools may keep talking to an old IP after a failover. Make sure your clients respect TTLs and refresh connections.

## Try it yourself

```bash
$ dig example.com A +noall +answer          # the A record and its TTL
$ dig www.github.com +noall +answer         # follow a CNAME chain
$ dig example.com MX +short                 # mail servers
$ dig example.com NS +short                 # authoritative name servers
$ dig +trace example.com                    # walk root → TLD → authoritative yourself
$ dig @1.1.1.1 example.com +short           # ask a specific resolver
```

Run `dig example.com` twice against the same resolver and watch the TTL in the answer go **down** between runs — you are seeing the resolver's cache counting down.

## Common mistakes

- **Long TTLs on records you may need to change quickly**, discovered only during an emergency.
- **Pointing DNS straight at individual servers** instead of at load balancers, so a dead server keeps receiving traffic until caches expire.
- **CNAME at the zone apex** — not allowed; use your provider's ALIAS/flattening feature.
- **Relying on DNS round robin for health-aware balancing.** DNS does not know if a server is down.
- **Forgetting the AAAA record**, or publishing an AAAA record for a server that does not actually listen on IPv6 — IPv6-preferring clients then fail or slow down.
- **No monitoring of domain expiry and certificates (CAA mismatch).**

## Interview questions to practise

**1. Walk through what happens when you type a domain name into your browser, up to getting the IP.**
The browser checks its cache, then the OS cache. If not cached, the OS asks a recursive resolver. The resolver, if it has nothing cached, asks a root server (which refers it to the TLD servers), then the TLD server (which refers it to the domain's authoritative servers), then the authoritative server, which returns the A/AAAA record. The resolver caches the answer for its TTL and returns it to the client.

**2. What is TTL and how would you choose it?**
TTL tells resolvers how many seconds they may cache a record. Long TTLs mean fewer lookups and faster responses, but slow changes; short TTLs make changes and failovers fast, at the cost of more lookups. Use short TTLs (e.g. 60–300 s) for records involved in failover or upcoming migrations, longer ones for stable records.

**3. Can DNS be used for load balancing? What are the limits?**
Yes — round robin, weighted, latency-based and geo routing, plus health-checked failover. The limits: caching means changes are not instant and the spread can be uneven; DNS sees resolvers, not individual users; plain round robin has no health awareness. So DNS is best for choosing a region or endpoint, with real load balancers doing per-request balancing.

**4. What is the difference between an A record and a CNAME?**
An A record maps a name directly to an IPv4 address. A CNAME maps a name to another name, which then must be resolved. A CNAME cannot coexist with other records on the same name, so it cannot be used at the zone apex.

**5. How would you make DNS itself highly available?**
Use a managed authoritative DNS provider that serves from many anycast locations, consider a second provider for critical domains, keep TTLs appropriate for your failover needs, enable DNSSEC and registrar lock, auto-renew the domain, and monitor resolution from several locations.

## Key takeaways

- DNS maps names to addresses through a hierarchy: root → TLD → authoritative, with a recursive resolver doing the walking.
- Caching at every level makes DNS fast; TTL controls how long answers live in caches.
- Know the main records: A, AAAA, CNAME, MX, TXT, NS, SOA, CAA.
- DNS is a powerful routing tool — geo, latency, weighted and failover routing — but caching makes it coarse; pair it with load balancers.
- Plan TTLs before migrations, and treat DNS as critical infrastructure with redundancy and monitoring.

**Next:** many requests do not go straight from the user to your server — they pass through middlemen. Continue with [Proxies](/notes/system-design/proxies/).
