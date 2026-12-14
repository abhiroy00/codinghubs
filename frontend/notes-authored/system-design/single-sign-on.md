---
title: Single Sign-On
description: How one login gives access to many applications — identity providers and service providers, the SSO session, OIDC-based and SAML-based SSO step by step, social login, enterprise and college SSO, just-in-time provisioning and SCIM, single logout, multi-factor authentication, and the risks of putting all access behind one door.
---

## The idea in one sentence

**Single sign-on (SSO) lets a user log in once to a central identity provider and then use many separate applications without logging in again — each application trusts the identity provider's statement about who the user is, instead of keeping its own passwords.**

## A real-life picture: the college ID card and the festival wristband

At a music festival, you show your ticket and ID **once** at the main gate and receive a **wristband**. Every stage, food court and lounge just checks your wristband — no stage asks for your ID again. If security cancels your wristband, you lose access everywhere at once.

- The **main gate** is the identity provider (IdP).
- The **stages and food courts** are the applications (service providers).
- The **wristband** is the SSO session and the signed assertions/tokens.

## Why SSO?

| For | Benefit |
| --- | --- |
| **Users** | One login, one password (plus MFA) instead of a dozen; fewer forgotten passwords |
| **Security teams** | Central MFA, password policies, login monitoring, and one place to disable a departing employee or a compromised account |
| **Developers** | Applications do not store passwords or build login, reset and MFA flows |
| **Organisations and colleges** | Students and staff use their existing college or company account across tools: LMS, email, library, labs |
| **Compliance** | Central audit logs of who accessed what and when |

## The vocabulary

| Term | Meaning |
| --- | --- |
| **Identity provider (IdP)** | The system that authenticates users and vouches for them: Google Workspace, Microsoft Entra ID, Okta, Keycloak, a college's identity system |
| **Service provider (SP) / relying party (RP)** | An application that trusts the IdP: the LMS, the library portal, an admin panel |
| **Assertion / token** | The signed statement from the IdP: "this is user X, authenticated at time T, with these attributes" |
| **SSO session** | The IdP's own login session (a cookie on the IdP's domain) that makes the second and later logins silent |
| **Federation** | Trust between organisations' identity systems (a partner's staff logging in with their own company accounts) |

## How SSO works with OpenID Connect

Two applications, the LMS and the assignment portal, both use the same IdP via OIDC ([OAuth 2.0 and OpenID Connect](/notes/system-design/oauth2-and-openid-connect/)):

```text
 First application (LMS):
 Browser ──► lms.example.com            no local session → redirect to the IdP
 Browser ──► idp.example.com/authorize  no IdP session → show login page, password + OTP
         ◄── IdP sets ITS OWN session cookie (on idp.example.com) and redirects back with a code
 Browser ──► lms.example.com/callback?code=…   LMS exchanges the code, validates the ID token,
         ◄── LMS sets ITS OWN session cookie (on lms.example.com)                       ✔ logged in

 Second application (assignments), a few minutes later:
 Browser ──► assignments.example.com    no local session → redirect to the IdP
 Browser ──► idp.example.com/authorize  IdP session cookie is present → NO login page
         ◄── immediate redirect back with a code
 Browser ──► assignments.example.com/callback?code=…   validate, create local session      ✔ logged in silently
```

The key insight: **there are several sessions**. The IdP has one session; each application has its own. SSO works because the IdP's session lets it answer every application instantly.

## How SSO works with SAML

**SAML 2.0** (Security Assertion Markup Language) is an older, XML-based standard, still dominant in enterprise and university software.

```text
 1. User opens the app (SP)                    → SP creates an AuthnRequest (XML)
 2. Browser is redirected/posted to the IdP    → IdP authenticates the user (or uses its session)
 3. IdP returns a signed SAML Response         → an XML document with an Assertion:
                                                 subject (NameID), attributes (email, role, department),
                                                 conditions (audience, NotBefore/NotOnOrAfter)
 4. The browser POSTs it to the SP's Assertion Consumer Service URL
 5. SP verifies the XML signature with the IdP's certificate, checks audience,
    validity window and that it has not seen this assertion before → creates a local session
```

| | OIDC | SAML 2.0 |
| --- | --- | --- |
| Format | JSON, JWT | XML with XML signatures |
| Era | 2014+, built on OAuth 2.0 | 2005 |
| Mobile and SPA friendly | Yes | Poor |
| API access tokens | Yes (OAuth) | No (authentication only) |
| Common in | Modern apps, consumer login, cloud | Enterprise SaaS, universities, government |
| Pitfalls | Token validation, redirect URIs | XML signature wrapping attacks, complex parsing — always use a mature library |

A modern product often supports **both**: OIDC for its own apps and social login, SAML for enterprise and institutional customers who demand it. Identity brokers such as Keycloak can accept SAML from a college and issue OIDC tokens to your apps.

## Social login

"Continue with Google / Microsoft / Apple / GitHub" is SSO with a consumer identity provider via OIDC.

- ✔ Faster sign-up, no password to manage, email often already verified.
- ✘ Dependence on the provider; users who lose access to that account lose access to yours; account linking is tricky.
- Link accounts by **issuer + subject**, not by email alone. Automatically merging accounts because emails match can let an attacker take over an account if any provider returns unverified emails.

## Enterprise and institutional SSO

A B2B learning platform selling to colleges and companies typically offers:

- **Per-organisation IdP configuration**: each college connects its own IdP (Entra ID, Google Workspace, Okta, or a SAML IdP).
- **Home realm discovery**: the login page asks for the email, sees `@someuniversity.edu.in`, and sends the user to that college's IdP.
- **Just-in-time (JIT) provisioning**: the first successful SSO login creates the user account automatically from the assertion's attributes (name, email, department, role).
- **SCIM** (System for Cross-domain Identity Management): an API the IdP calls to **create, update and deactivate** users ahead of time. Deactivation matters most: when a student graduates or an employee leaves, SCIM removes access immediately, while JIT alone cannot.
- **Attribute and group mapping**: the IdP's "Faculty" group maps to your `educator` role; but your application still decides what an educator may do in each batch.

## Logging out

Single **sign-on** is easy; single **logout** is hard, because there are many sessions:

1. **Local logout** — end only this application's session. The IdP session may silently log the user back in on the next visit.
2. **IdP logout** — also end the IdP session (OIDC `end_session_endpoint` / RP-initiated logout).
3. **Single logout (SLO)** — the IdP tells every application to end its session (OIDC front-channel or back-channel logout, SAML SLO). Back-channel logout (server-to-server) is the more reliable form.

Practical design: short application sessions, back-channel logout where supported, token revocation, and a clear "Log out everywhere" option. On shared computers in college labs, make sure "log out" ends the IdP session too.

## Multi-factor authentication and SSO

Because one SSO account opens everything, it must be strongly protected:

- **MFA at the IdP**: an authenticator app (TOTP), push approval, or best of all **passkeys / FIDO2 security keys**, which resist phishing. SMS OTP is better than nothing but vulnerable to SIM swap and phishing.
- **Step-up authentication**: ask for MFA again before sensitive actions (changing bank details, issuing certificates, admin operations). OIDC carries `acr`/`amr` claims saying how the user authenticated, so apps can demand stronger methods.
- **Conditional access**: block or challenge logins from unusual countries, unmanaged devices or impossible travel.

## Risks and how to manage them

| Risk | Mitigation |
| --- | --- |
| **One compromised account opens everything** | Phishing-resistant MFA, anomaly detection, short sessions for sensitive apps, fast central disablement |
| **The IdP goes down → nobody can log in anywhere** | A highly available IdP (managed or clustered), existing app sessions that survive short outages, break-glass admin accounts |
| **Misconfigured trust** (wrong audience, accepting any issuer) | Strict validation of issuer, audience and signatures; per-tenant configuration tested in staging |
| **Stale access after offboarding** | SCIM deprovisioning, short sessions, periodic access reviews |
| **Token or assertion replay** | Short validity, nonce and one-time-use checks, HTTPS everywhere |

## Common mistakes

- **Thinking SSO means one shared session cookie** across different domains (browsers do not allow that; each app has its own session).
- **Implementing SAML parsing by hand** instead of using a well-tested library.
- **Matching users by email** across identity providers.
- **JIT provisioning without deprovisioning**, leaving graduates and former employees with access.
- **Only local logout** on shared computers.
- **Granting application permissions purely from IdP groups** without application-level authorisation checks.
- **No MFA on the IdP**, making the single door a single point of compromise.

## Interview questions to practise

**1. What is SSO and how does it work?**
Users authenticate once at an identity provider, which keeps its own session; each application redirects unauthenticated users to the IdP, receives a signed assertion or ID token, validates it and creates its own local session. Later applications get assertions silently because the IdP session already exists.

**2. OIDC vs SAML for SSO?**
Both let an IdP vouch for a user. OIDC uses JSON/JWT on top of OAuth 2.0 and suits modern web, mobile and API scenarios; SAML uses signed XML, is older and widespread in enterprise and education software, and is harder to implement safely. Many products support both.

**3. How would you add SSO for colleges to a learning platform?**
Per-college IdP configuration (OIDC or SAML), home realm discovery by email domain, JIT provisioning on first login plus SCIM for updates and deactivation, mapping IdP groups to platform roles while keeping object-level authorisation in the app, MFA enforced at the college IdP, and an identity broker such as Keycloak to normalise protocols.

**4. Why is single logout hard?**
Each application holds its own session in addition to the IdP's, on different domains; ending them all requires the IdP to notify every application (front-channel or back-channel logout), which can fail or be unsupported, so short sessions and token revocation are also needed.

**5. What are the security risks of SSO?**
A single compromised account or misconfigured trust exposes many applications, and an IdP outage blocks all logins. Mitigate with phishing-resistant MFA, conditional access, strict token validation, high availability for the IdP, fast deprovisioning and audit logging.

## Key takeaways

- SSO = one login at an identity provider, trusted by many applications, each keeping its own session.
- OIDC (JSON/JWT) is the modern choice; SAML (XML) remains common in enterprises and universities.
- Provision with JIT plus SCIM deprovisioning; link accounts by issuer and subject, not email.
- Single logout is hard; use short sessions, back-channel logout and revocation.
- Protect the single door with phishing-resistant MFA and keep the IdP highly available.

**Next:** how data is protected as it travels between all these systems — [SSL, TLS and mTLS](/notes/system-design/ssl-tls-mtls/).
