---
title: DNS and Domain Routing
description: DNS maps a hostname to records maintained by the authoritative nameservers. A domain bought through Namecheap uses a Route 53 hosted zone for DNS.
---
## The idea in one sentence

**DNS maps a hostname to records maintained by the authoritative nameservers.**

## A practical example

A domain bought through Namecheap uses a Route 53 hosted zone for DNS.

**Study focus** — Domain setup: Route 53, Namecheap DNS configuration

Plan with local resources and placeholders. Provisioning cloud services can incur charges.

```text
Registrar delegation -> authoritative nameservers
learn.example -> CNAME -> hosting.example
Resolver cache -> previously returned answer until expiry
```

## How it works

Edit records at the authoritative provider. An A record holds an IPv4 address while CNAME refers to another hostname. A provider-specific alias may serve an apex domain where ordinary CNAME rules are unsuitable.

### A closer look

A successful DNS lookup confirms a name resolves but says nothing about which website a reverse proxy will serve for that hostname. Verify the host configuration and valid certificate independently. During a change, lower an appropriate TTL in advance where practical and respect the previous value until caches have had time to expire.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **DNS and Domain Routing** | Changing a DNS record has no effect | Identify the authoritative nameservers and cached TTL |
| [GitHub Actions CI and CD](/notes/python-full-stack/github-actions-ci-and-cd/) | The deployed binary differs from staging | Promote the approved immutable build |
| [Certbot and HTTPS Renewal](/notes/python-full-stack/certbot-and-https-renewal/) | Renewal succeeded but the browser sees expiry | Inspect the active certificate at TLS termination |

## Interview question

**Why can visitors see different targets temporarily?**

Resolvers cache prior answers for their remaining TTL. A new value cannot instantly clear every cache.

## Practice exercise

Plan a paper migration with the old destination available during the transition. Include certificate readiness and rollback records.

### Check your solution

Both destinations should continue serving the intended site during the cache transition. The authoritative answer should change first and previously cached clients can follow later.

## Key takeaways

- Identify the authoritative nameservers and cached TTL.
- DNS maps a hostname to records maintained by the authoritative nameservers.

## Module revision

From [Database Backups and Recovery](/notes/python-full-stack/database-backups-and-recovery/)

**Why restore into isolation first?**

It prevents accidental overwrites and allows integrity, permissions and recent records to be checked before traffic moves.

**Next:** [Certbot and HTTPS Renewal](/notes/python-full-stack/certbot-and-https-renewal/).
