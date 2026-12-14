---
title: OAuth 2.0 and OpenID Connect
description: Delegated authorisation and login explained clearly — the roles in OAuth 2.0, the authorization code flow with PKCE step by step, client credentials and device flows, access, refresh and ID tokens, JWT structure and validation, scopes, OpenID Connect for identity, token storage in browsers and mobile apps, and the security mistakes to avoid.
---

## The idea in one sentence

**OAuth 2.0 is a standard way for a user to let an application access their data in another service — without giving that application their password — by having the service issue the application a limited, expiring access token; OpenID Connect (OIDC) is a thin layer on top of OAuth 2.0 that also tells the application who the user is, which is what "Log in with Google" uses.**

- **Authentication** — who are you? (OIDC)
- **Authorisation** — what are you allowed to do? (OAuth 2.0)

## A real-life picture: the hotel key card

At a hotel, you prove your identity **once** at the reception desk with your ID. Reception gives you a **key card**:

- it opens **only** your room and the gym, not other rooms (limited **scope**),
- it **expires** at checkout (limited **lifetime**),
- the doors do not need to know who you are; they just check that the card is valid,
- if you lose it, reception can cancel it without changing your ID.

You never hand your passport to the gym. OAuth works the same way: you prove who you are to the **authorisation server** (reception), and applications receive a **token** (key card) that **resource servers** (doors) accept.

## Why not just share the password?

Before OAuth, apps asked for your email password to import your contacts. That meant:

- the app could do **anything** your account could do, forever,
- you could not revoke one app without changing your password everywhere,
- every app stored your password, and one leak exposed everything.

OAuth replaces passwords with **scoped, expiring, revocable tokens**.

## The four roles

| Role | Who | Example |
| --- | --- | --- |
| **Resource owner** | The user who owns the data | A student |
| **Client** | The application that wants access | The Coding Hub mobile app, or a third-party calendar app |
| **Authorisation server (AS)** | Authenticates the user, gets consent, issues tokens | Google, Microsoft Entra ID, Auth0, Keycloak, your own auth service |
| **Resource server (RS)** | The API that holds the data and accepts tokens | The learning platform API, the Google Calendar API |

## The tokens

| Token | Purpose | Typical lifetime | Who reads it |
| --- | --- | --- | --- |
| **Access token** | Presented to APIs to access resources | 5–60 minutes | Resource servers |
| **Refresh token** | Gets new access tokens without asking the user again | Days to months; should rotate on use | Only the authorisation server |
| **ID token** (OIDC) | Tells the client who logged in | Minutes | Only the client — never send it to APIs as an access token |
| **Authorisation code** | A one-time, short-lived voucher exchanged for tokens | Seconds to a minute | The authorisation server |

Short access-token lifetimes limit the damage if one leaks; refresh tokens keep users logged in.

## The authorisation code flow with PKCE (the one to know)

This is the recommended flow for web apps, single-page apps and mobile apps. **PKCE** (Proof Key for Code Exchange, pronounced "pixie") protects the code from being stolen and used by someone else.

```text
 User        Client app                         Authorisation server               API
  │  click "Log in"                                      │                          │
  │────────────►│ 1. create code_verifier (random secret)│                          │
  │             │    code_challenge = SHA256(verifier)   │                          │
  │             │ 2. redirect browser to /authorize ─────►│                          │
  │             │    ?response_type=code&client_id=…     │                          │
  │             │    &redirect_uri=…&scope=openid profile courses:read             │
  │             │    &state=xyz&code_challenge=…&code_challenge_method=S256        │
  │◄────────────────────── 3. login page + consent ──────│                          │
  │──────────── 4. enter password / OTP, approve ────────►│                          │
  │             │◄── 5. redirect to redirect_uri?code=AbC&state=xyz                 │
  │             │ 6. check state; POST /token ───────────►│                          │
  │             │    code=AbC&code_verifier=<secret>     │ verify SHA256(verifier)  │
  │             │◄── 7. access_token, refresh_token, id_token                       │
  │             │ 8. GET /me/courses  Authorization: Bearer <access_token> ────────►│
  │             │◄──────────────────────────────────────── 9. data ─────────────────│
```

Why each piece exists:

- **The code comes back through the browser, but the tokens do not.** The code is exchanged in step 6 by a direct call, so tokens never appear in the browser's address bar or history.
- **PKCE**: only the app that created the `code_verifier` can exchange the code. A malicious app that intercepts the redirect gets a useless code.
- **`state`**: a random value checked on return, protecting against cross-site request forgery (an attacker logging you into *their* account).
- **Exact `redirect_uri` matching**: the server only redirects to pre-registered URLs, so codes cannot be sent to an attacker's site.
- **Confidential clients** (server-side web apps) also authenticate with a client secret at the token endpoint; **public clients** (SPAs and mobile apps) cannot keep secrets, so PKCE is essential for them.

The token response:

```json
{
  "access_token": "eyJhbGciOiJSUzI1NiIsImtpZCI6ImsxIn0…",
  "token_type": "Bearer",
  "expires_in": 900,
  "refresh_token": "8xLOxBtZp8…",
  "scope": "openid profile courses:read",
  "id_token": "eyJhbGciOiJSUzI1NiIsImtpZCI6ImsxIn0…"
}
```

## Other flows (grant types)

| Flow | For | How |
| --- | --- | --- |
| **Authorisation code + PKCE** | Users logging into web, SPA and mobile apps | As above |
| **Client credentials** | Machine-to-machine, no user (a reporting job calling an API) | The client authenticates with its own credentials and gets a token for itself |
| **Device authorisation** | Devices with no browser or keyboard (smart TVs, CLIs) | The device shows a code; the user approves on their phone |
| **Refresh token** | Getting a new access token | Exchange the refresh token at the token endpoint |
| ~~Implicit~~ | Old SPAs | **Deprecated**: tokens in the URL fragment leak; use code + PKCE |
| ~~Resource owner password~~ | Apps collecting the user's password | **Deprecated**: defeats the purpose of OAuth |

OAuth 2.1 (consolidating current best practice) requires PKCE for all clients and removes the implicit and password grants.

## Scopes and consent

**Scopes** describe what the token allows: `courses:read`, `assignments:write`, `profile`. The user sees them on the consent screen ("Coding Hub Calendar wants to: see your class schedule"), and the resource server checks them:

- request the **fewest scopes** needed (least privilege),
- scopes are **coarse permissions**: the API still checks object-level rules ("this student can read *this* batch's schedule").

## JWT access tokens: structure and validation

Many authorisation servers issue access tokens as **JWTs** (JSON Web Tokens): three Base64URL parts separated by dots — header, payload (claims), signature.

```json
{ "alg": "RS256", "kid": "k1", "typ": "at+jwt" }
```

```json
{
  "iss": "https://auth.example.com",
  "sub": "student-5012",
  "aud": "https://api.example.com",
  "exp": 1765706400,
  "iat": 1765705500,
  "scope": "courses:read assignments:write",
  "roles": ["student"]
}
```

A resource server **must** validate every token:

```python
import jwt                              # PyJWT
from jwt import PyJWKClient

JWKS = PyJWKClient("https://auth.example.com/.well-known/jwks.json")   # public keys, cached


def verify_access_token(token: str) -> dict:
    signing_key = JWKS.get_signing_key_from_jwt(token)                  # chosen by the "kid" header
    claims = jwt.decode(
        token,
        signing_key.key,
        algorithms=["RS256"],               # never accept "none" or an algorithm chosen by the token
        audience="https://api.example.com", # the token must be meant for THIS API
        issuer="https://auth.example.com",
        options={"require": ["exp", "iat", "sub"]},
        leeway=30,                          # small allowance for clock differences
    )
    return claims


def require_scope(claims: dict, needed: str) -> None:
    if needed not in claims.get("scope", "").split():
        raise PermissionError(f"missing scope {needed}")
```

Checks: **signature** (with the issuer's public keys, fetched from its JWKS endpoint and cached, which supports key rotation), **algorithm** allow-list, **issuer**, **audience**, **expiry**, and then **scopes**.

**JWT trade-off:** self-contained tokens can be validated without calling the authorisation server (fast, scalable), but **cannot be revoked instantly**: a stolen token works until it expires. Hence short lifetimes. The alternative is **opaque tokens** checked through the AS's **introspection** endpoint (revocable, but one extra call, usually cached briefly).

## OpenID Connect: adding identity

OAuth alone says "this token may read courses", not "this is Asha". **OpenID Connect** adds:

- the **`openid` scope**, which asks for identity,
- the **ID token**: a signed JWT with claims about the authentication — `sub` (a stable user ID), `iss`, `aud` (the client ID), `exp`, `nonce`, `auth_time`, and optionally `email`, `name`,
- a **UserInfo endpoint** for more profile data,
- **discovery** (`/.well-known/openid-configuration`), which publishes all endpoints and keys, so clients configure themselves.

The client validates the ID token (signature, issuer, **audience = its own client ID**, expiry, `nonce` matching the one it sent) and then creates **its own session** for the user.

Key rule: identify users by **`iss` + `sub`**, not by email. Emails change and can be reused; `sub` is stable per issuer.

## Where to store tokens

### Browser applications

| Option | Risk |
| --- | --- |
| `localStorage` / `sessionStorage` | Any XSS (injected script) can read and steal tokens |
| JavaScript memory only | Lost on reload; still exposed to XSS while running |
| **HttpOnly, Secure, SameSite cookies set by your own backend** | JavaScript cannot read them; needs CSRF protection for state-changing requests |

A widely recommended pattern for SPAs is the **Backend for Frontend (BFF)**: a small server-side component performs the OAuth flow, keeps the tokens on the server, and gives the browser only an HttpOnly session cookie ([API gateway](/notes/system-design/api-gateway/)).

### Mobile apps

- Use the system browser (ASWebAuthenticationSession on iOS, Custom Tabs on Android) for login, never an embedded web view (the app could read the password).
- Use authorisation code + PKCE, with claimed HTTPS redirect links (App Links / Universal Links).
- Store refresh tokens in the **Keychain / Keystore** (in Expo apps, `expo-secure-store`), never in plain storage.

## Refresh token safety

- **Rotate** refresh tokens: each use returns a new refresh token and invalidates the old one.
- **Detect reuse**: if an old refresh token is used again, someone has stolen it — revoke the whole token family and force a new login.
- Bind sessions to devices, allow users to see and revoke sessions ("log out of all devices"), and revoke on password change.

## Building your own vs using a provider

- **Use a proven identity provider** (Keycloak, Authentik or Ory self-hosted; or Auth0, Okta, AWS Cognito, Firebase Auth, Microsoft Entra ID managed) rather than writing an authorisation server from scratch.
- Your own app can still have simple **first-party login** (email + password or OTP → session or JWT) without full OAuth. OAuth becomes necessary for **third-party access**, **social login**, and **single sign-on** across apps ([single sign-on](/notes/system-design/single-sign-on/)).
- Libraries: Authlib (Python), django-allauth, oauthlib, AppAuth (mobile), openid-client (Node).

## Common mistakes

- **Using the implicit flow** or putting tokens in URLs.
- **Skipping PKCE or `state`**, or allowing wildcard redirect URIs.
- **Accepting ID tokens as API access tokens**, or not checking the audience — a token for another API is accepted by yours.
- **Not validating signature, algorithm, issuer and expiry** (or trusting `alg: none`).
- **Long-lived access tokens** with no way to revoke them.
- **Tokens in localStorage** in an app vulnerable to XSS.
- **Identifying users by email** instead of issuer + subject.
- **Over-broad scopes** requested "just in case".
- **Treating OAuth scopes as complete authorisation** and skipping object-level checks.

## Interview questions to practise

**1. What is the difference between OAuth 2.0 and OpenID Connect?**
OAuth 2.0 is for delegated authorisation: it issues access tokens that let a client call APIs within granted scopes. OpenID Connect builds on it for authentication: it adds the `openid` scope, a signed ID token describing who logged in, a UserInfo endpoint and discovery.

**2. Walk through the authorisation code flow with PKCE.**
The client creates a random code verifier and its SHA-256 challenge, redirects the user to the authorise endpoint with client ID, redirect URI, scopes, state and challenge; the user logs in and consents; the server redirects back with a one-time code; the client checks state and exchanges the code plus verifier at the token endpoint; the server verifies the challenge and returns access, refresh and (with OIDC) ID tokens.

**3. Why is PKCE needed?**
Public clients like mobile apps and SPAs cannot keep a client secret, and authorisation codes can be intercepted (for example by another app registered for the same redirect scheme). PKCE ensures only the client that started the flow, which holds the verifier, can redeem the code.

**4. JWT access tokens vs opaque tokens?**
JWTs are self-contained and validated locally with public keys — fast and scalable but not instantly revocable, so lifetimes must be short. Opaque tokens are random strings checked via the authorisation server's introspection endpoint — revocable immediately but requiring a network call (often cached).

**5. How should a single-page app store tokens?**
Ideally not in JavaScript-accessible storage at all: use a Backend for Frontend that performs the OAuth flow and keeps tokens server-side, giving the browser an HttpOnly, Secure, SameSite cookie, with CSRF protection and strong XSS defences.

## Key takeaways

- OAuth 2.0 delegates scoped, expiring, revocable access without sharing passwords; OIDC adds identity.
- Use authorisation code + PKCE for user-facing apps, client credentials for machines.
- Access tokens go to APIs; ID tokens stay with the client; refresh tokens stay secret and rotate.
- Validate JWT signature, algorithm, issuer, audience, expiry and scopes on every request.
- Keep tokens out of JavaScript-readable storage, and use a proven identity provider.

**Next:** logging in once and accessing many applications — [single sign-on](/notes/system-design/single-sign-on/).
