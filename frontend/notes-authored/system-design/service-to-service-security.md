---
title: Service-to-Service Security
description: Securing the calls between your own services — zero trust instead of a trusted network, workload identity with mTLS and SPIFFE, service tokens with OAuth client credentials, propagating user identity safely, token exchange, authorisation policies, secrets management, network policies, and audit logging.
---

## The idea in one sentence

**Service-to-service security makes every internal call prove which service is calling (authentication), check that this service — and the user it acts for — is allowed to do this (authorisation), and travel encrypted, instead of trusting any request simply because it comes from inside the network.**

## A real-life picture: the office building with badge readers

An old office had one security guard at the front door. Once inside, anyone could walk into the server room, the finance office or the CEO's cabin. A thief who slipped past the guard — or a disgruntled insider — could go anywhere.

A modern office gives everyone a **badge**, and **every door has a reader**: the finance office opens only for finance staff, the server room only for IT, and every entry is **logged**. Getting through the front door no longer means access to everything.

That is the shift from a **perimeter** model to **zero trust**.

## Why the "trusted internal network" fails

The classic model was "hard shell, soft centre": a firewall at the edge, and inside, services trust each other freely, often over plain HTTP. It fails because:

- **One foothold opens everything.** A vulnerable dependency, a leaked developer laptop credential, or a compromised container lets an attacker call any internal API — "lateral movement".
- **Insiders and misconfigurations** exist: a test script hitting the production payment service; an engineer with too much access.
- **There is no clear perimeter** in cloud, Kubernetes, multi-cloud and remote-work environments.
- **Audit and compliance** require knowing *which service* (and which user) did what.

**Zero trust** principles: never trust based on network location; always authenticate and authorise every request; grant least privilege; encrypt everywhere; assume breach and limit the blast radius.

## The three questions for every internal call

```text
 Orders service ──── POST /charges ────► Payments service
   1. Who is calling?            → workload identity (mTLS certificate or service token)
   2. On whose behalf?           → end-user identity propagated (e.g. student 5012), if any
   3. Is this allowed?           → policy: orders may call POST /charges; student 5012 owns order 9134
```

## 1. Workload identity: proving which service is calling

### Option A: mutual TLS with automatically issued certificates

Each service instance gets a **short-lived X.509 certificate** that encodes its identity, and both sides verify each other in the TLS handshake ([SSL, TLS and mTLS](/notes/system-design/ssl-tls-mtls/)).

**SPIFFE** (Secure Production Identity Framework for Everyone) standardises these identities as URIs:

```text
 spiffe://codinghubs.in/ns/learning/sa/payments-service
 spiffe://codinghubs.in/ns/learning/sa/orders-service
```

**SPIRE**, or a service mesh such as **Istio** or **Linkerd**, issues these certificates to workloads after verifying what they are (for example, which Kubernetes service account a pod runs as), rotates them every few hours, and handles the mTLS handshake in a sidecar or node proxy — **without application code changes**.

- ✔ Strong, cryptographic, automatically rotated; also encrypts traffic.
- ✘ Needs a mesh or identity infrastructure; identity is per service, not per user.

### Option B: service tokens (OAuth client credentials)

Each service has its own client ID and credentials, and obtains an access token from the authorisation server using the **client credentials** grant ([OAuth 2.0 and OpenID Connect](/notes/system-design/oauth2-and-openid-connect/)):

```python
import time

import requests


class ServiceTokenProvider:
    """Fetches and caches an access token for this service (client credentials grant)."""

    def __init__(self, token_url: str, client_id: str, client_secret: str, audience: str):
        self.token_url, self.client_id, self.client_secret = token_url, client_id, client_secret
        self.audience = audience
        self.token, self.expires_at = None, 0.0

    def get(self) -> str:
        if self.token is None or time.time() > self.expires_at - 60:      # refresh a minute early
            response = requests.post(self.token_url, timeout=5, data={
                "grant_type": "client_credentials",
                "client_id": self.client_id,
                "client_secret": self.client_secret,
                "audience": self.audience,                                 # a token only for the payments API
                "scope": "charges:create",
            })
            response.raise_for_status()
            body = response.json()
            self.token, self.expires_at = body["access_token"], time.time() + body["expires_in"]
        return self.token
```

The payments service validates the JWT (issuer, **audience = payments**, expiry, scope `charges:create`) and reads the calling service's identity from the `sub` or `client_id` claim.

- ✔ Works anywhere HTTP works, without a mesh; scopes express permissions.
- ✘ Client secrets must be stored and rotated (or replaced with signed assertions or platform workload identity).

### Option C: platform workload identity

Clouds can give workloads identities without any secrets: **AWS IAM roles** for EC2/ECS/EKS pods, **GCP Workload Identity**, **Azure Managed Identity**, Kubernetes **projected service account tokens** (short-lived, audience-bound JWTs). Use them to call cloud services and, increasingly, your own services.

**Avoid**: shared static API keys copied into every service, and "authentication" by source IP address (IPs change, are reused and can be spoofed inside some networks).

## 2. Propagating the end user's identity

Most internal calls happen **on behalf of a user**. The payments service needs to know not only "orders is calling" but "for student 5012". Options:

| Approach | How | Risk |
| --- | --- | --- |
| **Plain headers** (`X-User-Id: 5012`) | Gateway sets it after authentication | Any compromised internal service can forge any user. Acceptable only together with strong workload identity, and with the gateway stripping client-sent copies |
| **Forward the user's access token** | Each service passes the original token on | Token must be valid for every downstream API (broad audience); a leak in any service exposes the user's full access |
| **Token exchange (RFC 8693)** | A service exchanges the user's token for a new, narrowly scoped token for the next service | More calls to the authorisation server, but least privilege |
| **Internal signed context token** | The gateway issues a short-lived, internally signed JWT carrying user ID, roles and tenant | Simple and verifiable; keep it short-lived and audience-bound |

A common, practical design:

```text
 Client ──user access token──► API gateway: verify token, strip spoofable headers
                                   │ mint short-lived internal JWT {sub: student-5012, roles, tenant, aud: orders}
                                   ▼
 Orders service (verifies internal JWT + mTLS identity of the gateway)
                                   │ exchange for {sub: student-5012, act: orders-service, aud: payments, scope: charges:create}
                                   ▼
 Payments service: checks the caller is orders-service (mTLS), the token is for payments,
                   and student 5012 owns order 9134 → charge
```

The `act` (actor) claim records **delegation**: "orders-service acting for student 5012" — valuable for authorisation and audit.

## 3. Authorisation: is this call allowed?

Authentication says *who*; authorisation decides *what*. Layers:

1. **Service-level policy** — which services may call which endpoints. In Istio:

   ```yaml
   apiVersion: security.istio.io/v1
   kind: AuthorizationPolicy
   metadata:
     name: payments-allow-orders
     namespace: learning
   spec:
     selector:
       matchLabels: { app: payments }
     action: ALLOW
     rules:
       - from:
           - source:
               principals: ["cluster.local/ns/learning/sa/orders-service"]
         to:
           - operation:
               methods: ["POST"]
               paths: ["/v1/charges"]
   ```

   Everything not explicitly allowed is denied ("default deny").

2. **Scope checks** on service tokens (`charges:create`).
3. **Object-level checks inside the service** — does student 5012 own order 9134? Can this educator mark attendance for batch 204? Only the service with the data can decide. This is where most real breaches happen (broken object-level authorisation, the top item in the OWASP API Security Top 10).

Policy engines such as **Open Policy Agent (OPA)**, **Cedar** or **OpenFGA** (relationship-based, Zanzibar-style) can centralise *rules* while each service still *enforces* them.

## 4. Encrypt everything in transit

- mTLS between services (mesh or SPIFFE), or at least TLS with verified certificates.
- TLS to databases, caches and brokers (`sslmode=verify-full` for PostgreSQL, TLS for Redis and Kafka), with per-service credentials.
- Never disable certificate verification inside the network "because it is internal".

## 5. Network segmentation as a second layer

Identity-based security is primary, but network controls reduce the blast radius:

- **Private subnets** for services and databases; only the load balancer is public.
- **Security groups / firewalls** that allow only needed ports between tiers.
- **Kubernetes NetworkPolicies** with default deny:

```yaml
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: payments-ingress
  namespace: learning
spec:
  podSelector:
    matchLabels: { app: payments }
  policyTypes: ["Ingress"]
  ingress:
    - from:
        - podSelector:
            matchLabels: { app: orders }
      ports:
        - port: 8000
```

- **Egress control**: services that do not need the internet should not reach it (this blocks data exfiltration and many attack tools).

## 6. Secrets management

Services need database passwords, API keys for payment and SMS providers, signing keys.

- Store them in a **secrets manager**: HashiCorp Vault, AWS Secrets Manager, GCP Secret Manager, Azure Key Vault, or Kubernetes Secrets with encryption at rest and tight RBAC (plus External Secrets Operator or Sealed Secrets for GitOps).
- **Never** in source code, container images, CI logs or plain `.env` files committed to Git. Scan repositories for leaked secrets (gitleaks, GitHub secret scanning).
- **Least privilege**: each service gets only its own secrets and its own database user with only the permissions it needs.
- **Rotate** regularly and immediately after any suspected leak; prefer **dynamic, short-lived credentials** (Vault can create a database user valid for one hour).
- Keep signing keys in a **KMS or HSM** where possible.

## 7. Audit and detection

- Log every sensitive internal action with **service identity, user identity, action, resource, result, timestamp and trace ID**: "orders-service acting for student-5012 created charge ch_93 for order 9134: success".
- Protect logs from tampering (append-only storage, separate account).
- Alert on anomalies: a service calling an endpoint it never called before, denied requests spiking, secrets being read unusually often.

## Putting it together: a checklist

| Layer | Control |
| --- | --- |
| Identity | mTLS with SPIFFE/mesh, or client-credentials tokens, or platform workload identity |
| User context | Verified, short-lived, audience-bound tokens; token exchange for least privilege; never trust raw headers alone |
| Authorisation | Default deny between services; scopes; object-level checks in every service |
| Transport | TLS/mTLS everywhere, including databases and brokers |
| Network | Private subnets, security groups, NetworkPolicies, egress limits |
| Secrets | Secrets manager, least privilege, rotation, dynamic credentials, no secrets in code |
| Audit | Structured logs of who did what on whose behalf, tamper-resistant, monitored |

For a small team with a modular monolith, much of this collapses into: a private network, TLS to the database, per-environment secrets in a manager, strict object-level authorisation in code, and audit logs for sensitive actions. Add workload identity and mTLS as the number of services grows.

## Common mistakes

- **Trusting anything inside the network** and leaving internal APIs unauthenticated.
- **Shared, long-lived API keys** used by many services and never rotated.
- **Forwarding raw `X-User-Id` headers** that any service (or a client, if not stripped) can forge.
- **Broad-audience tokens** passed through every service.
- **Only gateway authorisation** with no object-level checks in services.
- **Secrets in Git, images or logs.**
- **Disabling TLS verification internally.**
- **No audit trail** of which service performed sensitive actions.

## Interview questions to practise

**1. What is zero trust, and how does it apply to microservices?**
Not trusting requests based on network location: every service call is authenticated (workload identity), authorised (least-privilege policies), and encrypted, with the assumption that an attacker may already be inside, limiting lateral movement.

**2. How can services authenticate each other?**
With mutual TLS using automatically issued, short-lived certificates (SPIFFE/SPIRE or a service mesh), with OAuth client-credentials access tokens validated for audience and scope, or with cloud platform workload identities — not with shared static keys or IP addresses.

**3. How do you pass the end user's identity to downstream services safely?**
Use verified, short-lived, audience-bound tokens rather than trusting raw headers: the gateway authenticates the user and issues an internal token, or services use token exchange to get narrowly scoped tokens per downstream service, carrying both the user (`sub`) and the acting service (`act`).

**4. Where should authorisation happen in a microservices system?**
At several layers: the gateway checks authentication and coarse permissions; service-to-service policies (default deny) restrict which services can call which endpoints; and each service enforces object-level authorisation using its own data.

**5. How would you manage secrets for 30 services?**
A central secrets manager with per-service access policies, injection at runtime, encryption at rest, audit logging, automatic rotation and short-lived dynamic credentials where possible, plus secret scanning in repositories and CI.

## Key takeaways

- Do not trust the internal network; authenticate, authorise and encrypt every call.
- Give each workload a cryptographic identity (mTLS/SPIFFE, client credentials or platform identity).
- Propagate user identity with verified, short-lived, narrowly scoped tokens; record delegation.
- Combine default-deny service policies with object-level checks inside services.
- Manage secrets centrally, segment networks, and audit who did what on whose behalf.

**Next:** practise OAuth and mutual TLS hands-on in the [Module 8 lab](/notes/system-design/lab-oauth-and-mtls/).
