---
title: Certbot and HTTPS Renewal
description: Certificate automation handles issuance and renewal while the serving endpoint must present the updated chain. A training portal runs Nginx on an approved EC2 host and needs a renewal plan.
---
## The idea in one sentence

**Certificate automation handles issuance and renewal while the serving endpoint must present the updated chain.**

## A practical example

A training portal runs Nginx on an approved EC2 host and needs a renewal plan.

**Study focus** — SSL certificates with Certbot / Let's Encrypt on EC2

Plan with local resources and placeholders. Provisioning cloud services can incur charges.

```text
Domain control validation -> certificate issuance
Protected private key -> Nginx TLS configuration
Renewal check -> reload -> external expiry verification
```

## How it works

Let's Encrypt can validate domain control through supported challenges. Certbot can automate appropriate flows. Use a staging environment for rehearsals and monitor the certificate actually presented to clients after reload.

### A closer look

For an HTTP-based challenge the expected validation path must reach the correct server. A DNS-based challenge relies on controlled changes to verification records. Choose a method compatible with the architecture and protect any automation credentials narrowly. Test renewal separately from first issuance because unattended execution may use a different account and environment.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **Certbot and HTTPS Renewal** | Renewal succeeded but the browser sees expiry | Inspect the active certificate at TLS termination |
| [DNS and Domain Routing](/notes/python-full-stack/dns-and-domain-routing/) | Changing a DNS record has no effect | Identify the authoritative nameservers and cached TTL |
| [CloudWatch and Application Logs](/notes/python-full-stack/cloudwatch-and-application-logs/) | Average latency hides a slow group | Inspect tail latency by route and revision |

## Interview question

**Why can renewal succeed yet visitors see expiry?**

A proxy or load balancer may still serve an older certificate or use a different termination point.

## Practice exercise

Draw each TLS termination point and record its renewal owner. Include a failed renewal alert and response procedure.

### Check your solution

The renewal owner should verify the certificate actually presented after reload. A failed renewal needs an alert with enough lead time to fix validation and retry safely.

## Key takeaways

- Inspect the active certificate at TLS termination.
- Certificate automation handles issuance and renewal while the serving endpoint must present the updated chain.

## Module revision

From [React on S3 and CloudFront](/notes/python-full-stack/react-on-s3-and-cloudfront/)

**Why avoid rewriting every failure?**

Missing scripts and genuine API errors need their actual status and content type.

**Next:** [CloudWatch and Application Logs](/notes/python-full-stack/cloudwatch-and-application-logs/).
