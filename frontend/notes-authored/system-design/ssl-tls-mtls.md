---
title: SSL, TLS and mTLS
description: How encryption in transit works — the goals of TLS, symmetric and asymmetric cryptography, certificates and the chain of trust, the TLS 1.3 handshake step by step, forward secrecy, Let's Encrypt and certificate automation, TLS termination choices, HSTS, mutual TLS for service identity, and common misconfigurations.
---

## The idea in one sentence

**TLS (Transport Layer Security, the successor of SSL) creates an encrypted, tamper-proof channel between a client and a server and proves the server's identity with a certificate; mutual TLS (mTLS) additionally makes the client present a certificate, so both sides prove who they are.**

Every `https://` page, every secure API call, and every encrypted connection to a database uses TLS. "SSL" is the old name; all SSL versions and TLS 1.0/1.1 are broken or deprecated — today you use **TLS 1.2 and 1.3**.

## A real-life picture: the sealed envelope and the notarised ID

Sending a postcard (plain HTTP) means every postman along the way can read it and even change what it says. TLS is like:

- putting the letter in a **sealed, tamper-evident envelope** that only the recipient can open (**confidentiality** and **integrity**), and
- first checking the recipient's **government ID, stamped by a trusted notary**, so you know you are writing to the real bank and not an impostor (**authentication** via certificates and certificate authorities).

mTLS is when the bank also checks **your** ID before talking to you.

## What TLS guarantees

| Goal | Meaning | Protects against |
| --- | --- | --- |
| **Confidentiality** | Only the two endpoints can read the data | Eavesdropping on public Wi-Fi, ISPs, compromised routers |
| **Integrity** | Any change in transit is detected | Injected ads or malware, altered amounts |
| **Authentication** | You are talking to the real `api.example.com` | Impostor servers, man-in-the-middle attacks |

TLS protects data **in transit**. It does not protect data on the server's disk (that is encryption at rest), and it does not make a malicious server honest.

## Two kinds of cryptography, used together

| | Symmetric | Asymmetric (public-key) |
| --- | --- | --- |
| Keys | One shared secret key | A key pair: public (shared with everyone) and private (kept secret) |
| Speed | Very fast | Much slower |
| Examples | AES-GCM, ChaCha20-Poly1305 | ECDHE key exchange, RSA and ECDSA signatures, Ed25519 |
| Problem | How do two strangers agree on the shared key? | Too slow for bulk data |

TLS uses **asymmetric cryptography during the handshake** to authenticate the server and agree on a fresh shared secret, then **symmetric encryption for all the data** that follows. The best of both.

**Digital signatures** are the other asymmetric tool: something signed with a private key can be verified by anyone with the public key, proving it came from the key's owner and was not changed.

## Certificates and the chain of trust

A **certificate** (X.509) binds a **public key** to an **identity** (a domain name), and is **signed by a Certificate Authority (CA)**. It contains:

- the **subject** and **Subject Alternative Names** (SANs) — the domain names it is valid for, e.g. `codinghubs.in`, `www.codinghubs.in`, `*.api.codinghubs.in`,
- the **public key**,
- the **issuer** (the CA) and the CA's **signature**,
- a **validity period** (public certificates now last at most about a year, and the industry is moving to much shorter lifetimes),
- allowed uses (server authentication, client authentication).

How does your browser decide to trust a certificate it has never seen?

```text
 Root CA certificate            ← pre-installed in the operating system / browser trust store
      │ signs
      ▼
 Intermediate CA certificate    ← sent by the server along with its own certificate
      │ signs
      ▼
 Server (leaf) certificate      ← "this public key belongs to api.codinghubs.in"
```

The client checks:

1. each signature in the chain up to a **trusted root**,
2. the requested hostname matches a **SAN** in the leaf certificate,
3. the certificates are **within their validity period**,
4. (ideally) they have **not been revoked** (OCSP or CRLs; browsers increasingly rely on short lifetimes and their own revocation lists).

If any check fails, the browser shows the "Your connection is not private" warning — which users should never be trained to click through.

**Certificate Transparency**: every publicly trusted certificate is recorded in public, append-only logs, so domain owners can discover certificates mis-issued for their domains.

## The TLS 1.3 handshake

TLS 1.3 completes the handshake in **one round trip** (TLS 1.2 needed two):

```text
 Client                                                        Server
   │── ClientHello ─────────────────────────────────────────────►│
   │   supported versions & cipher suites, a random value,        │
   │   key share (client's ephemeral ECDHE public key), SNI (hostname)
   │                                                              │
   │◄──────────────────────────────────────────── ServerHello ────│
   │   chosen cipher suite, server's key share                    │
   │   ── both sides now compute the same shared secret (ECDHE) ──│
   │◄──── {Certificate} {CertificateVerify} {Finished} (encrypted)│
   │   server's certificate chain, a signature proving it holds   │
   │   the private key, a MAC over the whole handshake            │
   │                                                              │
   │── {Finished} ───────────────────────────────────────────────►│
   │══════════ encrypted application data (HTTP) both ways ═══════│
```

Key ideas:

- **Ephemeral Diffie–Hellman (ECDHE)**: both sides generate temporary key pairs for this connection only and combine them into a shared secret that was **never sent over the network**.
- **Forward secrecy**: because those keys are thrown away, someone who records today's traffic and steals the server's private key next year **still cannot decrypt** it. TLS 1.3 makes this mandatory.
- **CertificateVerify**: the server signs the handshake with its certificate's private key, proving it really owns the certificate.
- **Finished**: each side checks that nobody tampered with the handshake messages.
- **SNI (Server Name Indication)**: the hostname in the ClientHello lets one IP address serve certificates for many domains.
- **Session resumption and 0-RTT**: returning clients can resume quickly; 0-RTT data can be **replayed** by an attacker, so it must only be used for idempotent requests.

TLS 1.3 also removed old, weak options (RSA key exchange, CBC-mode ciphers, SHA-1, compression), so there is far less to misconfigure.

## Where TLS is terminated

**Termination** is where the encrypted connection ends and traffic is decrypted:

| Option | Picture | Trade-off |
| --- | --- | --- |
| **At the load balancer or CDN only** | Client ═TLS═► LB ──plain HTTP──► app servers | Simple and fast; traffic inside your network is unencrypted |
| **Re-encryption** | Client ═TLS═► LB ═TLS═► app servers | Encrypted end to end inside the network; more certificates to manage |
| **Pass-through** | Client ═TLS═════════════► app server (LB forwards TCP) | The LB cannot inspect HTTP (no path routing, no header-based features) |

Modern "zero trust" thinking says **do not trust the internal network**: encrypt internal traffic too, ideally with mTLS between services ([service-to-service security](/notes/system-design/service-to-service-security/)).

## Getting and managing certificates

- **Let's Encrypt** (and other ACME CAs) issue free, publicly trusted certificates valid for 90 days, renewed automatically by an ACME client (Certbot, acme.sh, Caddy, Traefik, cert-manager on Kubernetes). The CA verifies you control the domain via an HTTP-01 challenge (a file on your web server) or a DNS-01 challenge (a TXT record; needed for wildcard certificates).
- Cloud load balancers and CDNs offer free managed certificates.
- **Automate renewal and monitor expiry.** Expired certificates are one of the most common causes of outages, at companies of every size. Alert at least 14–30 days before expiry.
- **Protect private keys**: restrict file permissions, use a secrets manager, or a hardware security module / cloud KMS for high-value keys.

A minimal Nginx TLS configuration:

```nginx
server {
    listen 443 ssl;
    http2 on;
    server_name api.example.com;

    ssl_certificate     /etc/letsencrypt/live/api.example.com/fullchain.pem;   # leaf + intermediates
    ssl_certificate_key /etc/letsencrypt/live/api.example.com/privkey.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_prefer_server_ciphers off;

    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
}

server {
    listen 80;
    server_name api.example.com;
    return 301 https://$host$request_uri;          # never serve content over plain HTTP
}
```

**HSTS** (HTTP Strict Transport Security) tells browsers to use HTTPS only for your domain from then on, preventing downgrade attacks on the first plain-HTTP request. Test configurations with tools such as SSL Labs' server test or `testssl.sh`.

## Mutual TLS (mTLS)

In normal TLS, only the **server** presents a certificate. In **mTLS**, the server also asks for a **client certificate** and verifies it against a CA it trusts:

```text
 Client service ═══ TLS handshake ═══► Server service
   presents: "orders-service" certificate      presents: "payments-service" certificate
   verifies: server cert chains to internal CA verifies: client cert chains to internal CA,
             and names payments-service                  then checks: may orders-service call this?
```

What mTLS gives you:

- **Strong identity for machines**, based on cryptographic keys instead of shared secrets or IP addresses.
- **Encryption of internal traffic.**
- A basis for **authorisation rules**: "only the orders service may call the payments service's charge endpoint".

Where it is used:

- **Service-to-service** traffic inside a platform, usually automated by a **service mesh** (Istio, Linkerd) or SPIFFE/SPIRE, which issue short-lived certificates to every workload and rotate them automatically.
- **Partner and banking APIs**, where the partner's client certificate identifies them.
- **IoT devices**, each with its own device certificate.
- **Database connections** (PostgreSQL `sslmode=verify-full` with client certificates).

The hard part of mTLS is not the handshake but **certificate lifecycle**: issuing an identity to every service, rotating certificates often (hours to days), revoking compromised ones, and distributing CA bundles. This is why meshes and SPIFFE exist.

## Common mistakes

- **Disabling certificate verification** in clients (`verify=False`, `InsecureSkipVerify`, `NODE_TLS_REJECT_UNAUTHORIZED=0`) "temporarily" — this removes all protection against man-in-the-middle attacks.
- **Expired certificates** due to manual renewal.
- **Serving only the leaf certificate** without intermediates, which breaks some clients.
- **Old protocols and ciphers** (TLS 1.0/1.1, RSA key exchange) left enabled.
- **Mixed content**: an HTTPS page loading scripts over HTTP.
- **No HTTP → HTTPS redirect or no HSTS.**
- **Private keys committed to Git** or baked into container images.
- **Assuming the internal network is safe** and leaving internal traffic unencrypted.

## Interview questions to practise

**1. What happens during a TLS 1.3 handshake?**
The client sends supported versions and ciphers, a random value, an ephemeral key share and the hostname (SNI). The server replies with its choice and key share; both derive a shared secret via ECDHE. The server sends its certificate chain, a signature over the handshake proving key ownership, and a Finished MAC; the client verifies the chain and hostname, sends its Finished, and encrypted data flows — all in one round trip.

**2. How does a browser decide whether to trust a certificate?**
It builds a chain from the server's certificate through intermediates to a root CA in its trust store, verifies each signature, checks the hostname against the SANs, checks validity dates and revocation status, and relies on Certificate Transparency policies.

**3. What is forward secrecy and why does it matter?**
Session keys come from ephemeral Diffie–Hellman keys discarded after the connection, so a later compromise of the server's long-term private key cannot decrypt previously recorded traffic.

**4. Where would you terminate TLS in a typical web architecture?**
At the CDN or load balancer for performance and HTTP-level routing, and re-encrypt to backends (or use mTLS between services) so internal traffic is also protected; pass-through only when the backend must see the original TLS connection.

**5. What is mTLS and when would you use it?**
Mutual TLS, where both client and server present and verify certificates. It gives strong, key-based identity and encryption for service-to-service calls, partner APIs, IoT devices and database connections; it requires automated certificate issuance and rotation, typically via a service mesh or SPIFFE.

## Key takeaways

- TLS provides confidentiality, integrity and server authentication; SSL and TLS below 1.2 are obsolete.
- Asymmetric crypto authenticates and agrees on keys; symmetric crypto encrypts the data.
- Trust comes from a certificate chain to a trusted root, plus hostname and validity checks.
- TLS 1.3 gives a one-round-trip handshake with mandatory forward secrecy.
- Automate certificates, enable HSTS, never disable verification, and use mTLS for machine identity.

**Next:** indexing the physical world — [geohashing and quadtrees](/notes/system-design/geohashing-and-quadtrees/).
