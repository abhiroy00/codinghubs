---
title: "Lab: OAuth 2.0 with PKCE and Mutual TLS"
description: Run Keycloak as an identity provider, log in with the authorization code flow and PKCE from a script, protect a FastAPI resource server with full JWT validation, use client credentials for a service, try tampered tokens and missing verifiers, then build your own certificate authority and secure a service with mutual TLS and identity-based authorisation.
---

## What you will build

Two halves, each showing one of this module's core ideas:

```text
 Part A — OAuth 2.0 / OpenID Connect
   login.py (public client, PKCE) ──browser login──► Keycloak (identity provider, Docker)
        │ access token                                    ▲ client credentials
        ▼                                                 │
   Courses API (FastAPI) ◄── reports job (confidential client)
   validates signature, issuer, audience, expiry, client

 Part B — mutual TLS
   Your own CA ──signs──► payments-service, orders-service, reports-service certificates
   orders-service ══mTLS══► Payments service: "who are you?" → certificate → "may you POST /charges?"
```

You will practise [OAuth 2.0 and OpenID Connect](/notes/system-design/oauth2-and-openid-connect/), [SSL, TLS and mTLS](/notes/system-design/ssl-tls-mtls/) and [service-to-service security](/notes/system-design/service-to-service-security/).

## What you need

- Docker with Compose v2, Python 3.10+, OpenSSL (included with Git Bash on Windows, macOS and Linux), and a browser.
- `pip install fastapi "uvicorn[standard]" "pyjwt[crypto]" requests`
- About 90 minutes.

```text
auth-lab/
├── docker-compose.yml
├── realm/codinghub-realm.json
├── api.py
├── login.py
├── tamper.py
├── certs/                 (created in Part B)
├── payments_server.py
└── call_payments.py
```

---

## Part A — OAuth 2.0 and OpenID Connect

### Step 1 — Configure the identity provider

`realm/codinghub-realm.json` defines a realm (a tenant) with two clients and one student. Keycloak imports it on start-up:

```json
{
  "realm": "codinghub",
  "enabled": true,
  "accessTokenLifespan": 300,
  "clients": [
    {
      "clientId": "courses-cli",
      "publicClient": true,
      "standardFlowEnabled": true,
      "directAccessGrantsEnabled": false,
      "redirectUris": ["http://localhost:8765/callback"],
      "attributes": { "pkce.code.challenge.method": "S256" },
      "protocolMappers": [
        {
          "name": "courses-api-audience",
          "protocol": "openid-connect",
          "protocolMapper": "oidc-audience-mapper",
          "config": { "included.custom.audience": "courses-api", "access.token.claim": "true" }
        }
      ]
    },
    {
      "clientId": "reports-job",
      "publicClient": false,
      "secret": "reports-secret-change-me",
      "serviceAccountsEnabled": true,
      "standardFlowEnabled": false,
      "protocolMappers": [
        {
          "name": "courses-api-audience",
          "protocol": "openid-connect",
          "protocolMapper": "oidc-audience-mapper",
          "config": { "included.custom.audience": "courses-api", "access.token.claim": "true" }
        }
      ]
    }
  ],
  "users": [
    {
      "username": "asha",
      "enabled": true,
      "email": "asha@example.com",
      "emailVerified": true,
      "firstName": "Asha",
      "lastName": "Rao",
      "credentials": [{ "type": "password", "value": "asha-lab-password", "temporary": false }]
    }
  ]
}
```

Notice:

- `courses-cli` is a **public client** (no secret), allows only the authorisation code flow, and **requires PKCE with S256**.
- `reports-job` is a **confidential client** that can use the **client credentials** grant.
- The **audience mapper** puts `courses-api` into the tokens' `aud` claim, so our API can check that a token was meant for it.
- Access tokens live only 5 minutes.
- The secret and password are for this local lab only; real secrets never go into files in a repository.

`docker-compose.yml`:

```yaml
services:
  keycloak:
    image: quay.io/keycloak/keycloak:26.0.7
    command: ["start-dev", "--import-realm"]
    environment:
      KC_BOOTSTRAP_ADMIN_USERNAME: admin
      KC_BOOTSTRAP_ADMIN_PASSWORD: admin
    volumes: ["./realm:/opt/keycloak/data/import:ro"]
    ports: ["8080:8080"]
```

```bash
$ docker compose up -d
$ curl -s http://localhost:8080/realms/codinghub/.well-known/openid-configuration
```

The discovery document lists every endpoint (`authorization_endpoint`, `token_endpoint`, `jwks_uri`, `end_session_endpoint`) and the supported features. Open `jwks_uri` too — those are the **public keys** your API will use to verify signatures. (Keycloak takes about a minute to start the first time.)

### Step 2 — The resource server

`api.py` accepts only tokens that pass **every** check:

```python
import jwt
from fastapi import Depends, FastAPI, Header, HTTPException
from jwt import PyJWKClient

ISSUER = "http://localhost:8080/realms/codinghub"
JWKS = PyJWKClient(f"{ISSUER}/protocol/openid-connect/certs")      # keys are fetched once and cached
ENROLMENTS = {"asha": ["System Design with AI", "Python for Data Science"]}

app = FastAPI()


def token_claims(authorization: str = Header(default="")) -> dict:
    scheme, _, token = authorization.partition(" ")
    if scheme.lower() != "bearer" or not token:
        raise HTTPException(401, "missing bearer token", headers={"WWW-Authenticate": "Bearer"})
    try:
        signing_key = JWKS.get_signing_key_from_jwt(token)
        return jwt.decode(
            token,
            signing_key.key,
            algorithms=["RS256"],          # an allow-list: never let the token choose
            audience="courses-api",        # was this token issued for THIS API?
            issuer=ISSUER,                 # by the identity provider we trust?
            leeway=30,
            options={"require": ["exp", "iat", "sub"]},
        )
    except jwt.PyJWTError as error:
        raise HTTPException(401, f"invalid token: {error}", headers={"WWW-Authenticate": "Bearer"})


@app.get("/me/courses")
def my_courses(claims: dict = Depends(token_claims)):
    if claims.get("azp") != "courses-cli":                      # azp = the client the token was issued to
        raise HTTPException(403, "this endpoint is for the student app")
    username = claims.get("preferred_username")
    return {"student": username, "sub": claims["sub"], "courses": ENROLMENTS.get(username, [])}


@app.get("/reports/enrolments")
def enrolment_report(claims: dict = Depends(token_claims)):
    if claims.get("azp") != "reports-job":
        raise HTTPException(403, "only the reports job may read this report")
    return {"total_enrolments": 1280, "requested_by": claims["azp"]}
```

```bash
$ uvicorn api:app --port 8000
$ curl -i localhost:8000/me/courses        # in another terminal: 401 with WWW-Authenticate: Bearer
```

### Step 3 — Log in with the authorisation code flow and PKCE

`login.py` plays the role of a mobile or desktop app: it creates a PKCE verifier and challenge, opens the browser, receives the code on a local redirect URL, checks `state`, and exchanges the code:

```python
import base64
import hashlib
import http.server
import json
import secrets
import sys
import urllib.parse
import webbrowser

import jwt
import requests

ISSUER = "http://localhost:8080/realms/codinghub"
CLIENT_ID = "courses-cli"
REDIRECT_URI = "http://localhost:8765/callback"
skip_verifier = "--skip-verifier" in sys.argv

verifier = secrets.token_urlsafe(64)                                  # the secret only this app knows
challenge = base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).rstrip(b"=").decode()
state = secrets.token_urlsafe(16)
received = {}


class Callback(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        query = urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query)
        received.update({key: values[0] for key, values in query.items()})
        self.send_response(200)
        self.end_headers()
        self.wfile.write(b"Login complete. You can close this tab.")

    def log_message(self, *args):
        pass


server = http.server.HTTPServer(("localhost", 8765), Callback)
authorize_url = f"{ISSUER}/protocol/openid-connect/auth?" + urllib.parse.urlencode({
    "response_type": "code",
    "client_id": CLIENT_ID,
    "redirect_uri": REDIRECT_URI,
    "scope": "openid profile",
    "state": state,
    "code_challenge": challenge,
    "code_challenge_method": "S256",
})
print("Opening the login page…")
webbrowser.open(authorize_url)
server.handle_request()                                               # wait for the redirect back

if received.get("state") != state:
    sys.exit("state mismatch: possible CSRF, refusing to continue")

form = {"grant_type": "authorization_code", "code": received["code"],
        "redirect_uri": REDIRECT_URI, "client_id": CLIENT_ID}
if not skip_verifier:
    form["code_verifier"] = verifier
response = requests.post(f"{ISSUER}/protocol/openid-connect/token", data=form, timeout=10)
if response.status_code != 200:
    sys.exit(f"token exchange failed: {response.status_code} {response.text}")

tokens = response.json()
access_token = tokens["access_token"]
print("Access token claims (decoded WITHOUT verification, for display only):")
print(json.dumps(jwt.decode(access_token, options={"verify_signature": False}), indent=2))
print("ID token is for this app only; its audience is:",
      jwt.decode(tokens["id_token"], options={"verify_signature": False})["aud"])

with open("access_token.txt", "w") as file:
    file.write(access_token)

api = requests.get("http://localhost:8000/me/courses",
                   headers={"Authorization": f"Bearer {access_token}"}, timeout=10)
print("API says:", api.status_code, api.json())
```

```bash
$ python login.py
```

Log in as `asha` / `asha-lab-password`. The script prints the access token's claims and the API's answer. Find these claims in the output: `iss`, `sub`, `aud` (it contains `courses-api`), `azp` (`courses-cli`), `exp`, `scope`, `preferred_username`. Note that the **ID token's audience is the client** (`courses-cli`), not the API — ID tokens are not for calling APIs.

### Step 4 — Prove that PKCE matters

```bash
$ python login.py --skip-verifier
```

You log in successfully in the browser, and you receive a valid authorisation code — but the token exchange **fails** (`invalid_grant`, PKCE verifier missing). Anyone who steals the code from the redirect cannot redeem it without the verifier that never left your app.

### Step 5 — A service token with client credentials

```bash
$ curl -s -X POST http://localhost:8080/realms/codinghub/protocol/openid-connect/token \
       -d grant_type=client_credentials -d client_id=reports-job -d client_secret=reports-secret-change-me
```

Copy the `access_token` and call both endpoints with it:

```bash
$ TOKEN=<paste the access_token here>
$ curl -s -H "Authorization: Bearer $TOKEN" localhost:8000/reports/enrolments     # 200
$ curl -s -H "Authorization: Bearer $TOKEN" localhost:8000/me/courses             # 403: a service is not a student
$ curl -s -H "Authorization: Bearer $(cat access_token.txt)" localhost:8000/reports/enrolments   # 403: a student is not the job
```

There is no user and no browser in this flow — the job authenticates as itself. And a valid token is **not** enough: each endpoint also checks **which client** the token belongs to.

### Step 6 — Attack your own API

`tamper.py` tries to turn Asha's token into someone else's:

```python
import base64
import json

import requests

token = open("access_token.txt").read().strip()
header, payload, signature = token.split(".")


def b64decode(part: str) -> bytes:
    return base64.urlsafe_b64decode(part + "=" * (-len(part) % 4))


def b64encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode()


claims = json.loads(b64decode(payload))
claims["preferred_username"] = "admin"                            # pretend to be someone else
forged = f"{header}.{b64encode(json.dumps(claims).encode())}.{signature}"

unsigned_header = b64encode(json.dumps({"alg": "none", "typ": "JWT"}).encode())
alg_none = f"{unsigned_header}.{b64encode(json.dumps(claims).encode())}."   # no signature at all

for label, candidate in [("original", token), ("edited payload", forged), ("alg=none", alg_none)]:
    response = requests.get("http://localhost:8000/me/courses",
                            headers={"Authorization": f"Bearer {candidate}"}, timeout=10)
    print(f"{label:15} {response.status_code} {response.text[:90]}")
```

```bash
$ python tamper.py
```

The edited token fails **signature verification**, and the `alg=none` token is rejected because the API only allows RS256. Wait 5 minutes and run it again: now even the original fails with **expired**. This is why short lifetimes matter — and why refresh tokens exist.

---

## Part B — Mutual TLS between services

### Step 7 — Create your own certificate authority and certificates

```bash
$ mkdir -p certs && cd certs

# 1. A private CA for internal services
$ openssl req -x509 -newkey rsa:2048 -nodes -days 30 -keyout ca.key -out ca.crt -subj "/CN=Coding Hub Lab Internal CA"

# 2. The payments server's certificate (valid for the name localhost)
$ printf "subjectAltName=DNS:localhost\nextendedKeyUsage=serverAuth\n" > server.ext
$ openssl req -newkey rsa:2048 -nodes -keyout server.key -out server.csr -subj "/CN=payments-service"
$ openssl x509 -req -in server.csr -CA ca.crt -CAkey ca.key -CAcreateserial -days 30 -extfile server.ext -out server.crt

# 3. Client certificates for two internal services
$ printf "extendedKeyUsage=clientAuth\n" > client.ext
$ for name in orders-service reports-service; do
    openssl req -newkey rsa:2048 -nodes -keyout $name.key -out $name.csr -subj "/CN=$name"
    openssl x509 -req -in $name.csr -CA ca.crt -CAkey ca.key -CAcreateserial -days 30 -extfile client.ext -out $name.crt
  done

# 4. An attacker's certificate from a DIFFERENT CA, with a convincing name
$ openssl req -x509 -newkey rsa:2048 -nodes -days 30 -keyout evil-ca.key -out evil-ca.crt -subj "/CN=Evil CA"
$ openssl req -newkey rsa:2048 -nodes -keyout evil.key -out evil.csr -subj "/CN=orders-service"
$ openssl x509 -req -in evil.csr -CA evil-ca.crt -CAkey evil-ca.key -CAcreateserial -days 30 -extfile client.ext -out evil.crt
$ cd ..

$ openssl x509 -in certs/orders-service.crt -noout -subject -issuer -dates -ext extendedKeyUsage
```

Real platforms use SPIFFE IDs in the certificate's URI SAN (`spiffe://…/orders-service`) and rotate certificates every few hours automatically; we use the common name to keep the lab readable.

### Step 8 — The payments service: require and authorise client certificates

`payments_server.py` uses only Python's standard library, so you can see exactly what TLS is doing:

```python
import json
import ssl
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

# Which caller identity may perform which action: default deny.
ALLOWED = {
    "POST /charges": {"orders-service"},
    "GET /charges": {"orders-service", "reports-service"},
}


class Handler(BaseHTTPRequestHandler):
    def caller_identity(self) -> str:
        certificate = self.connection.getpeercert()                     # already verified against ca.crt
        subject = dict(field[0] for field in certificate["subject"])
        return subject["commonName"]

    def handle_call(self) -> None:
        length = int(self.headers.get("Content-Length", 0))
        self.rfile.read(length)                                         # consume any request body
        caller = self.caller_identity()
        action = f"{self.command} {self.path}"
        if caller not in ALLOWED.get(action, set()):
            self.reply(403, {"error": f"{caller} is not allowed to {action}"})
            return
        self.reply(200, {"ok": True, "caller": caller, "action": action})

    do_GET = do_POST = handle_call

    def reply(self, status: int, body: dict) -> None:
        data = json.dumps(body).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)


context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
context.minimum_version = ssl.TLSVersion.TLSv1_2
context.load_cert_chain("certs/server.crt", "certs/server.key")
context.load_verify_locations("certs/ca.crt")                           # trust ONLY our internal CA
context.verify_mode = ssl.CERT_REQUIRED                                 # no client certificate, no connection

server = ThreadingHTTPServer(("localhost", 8443), Handler)
server.socket = context.wrap_socket(server.socket, server_side=True)
print("payments-service listening on https://localhost:8443 (mTLS required)")
server.serve_forever()
```

```bash
$ python payments_server.py
```

### Step 9 — Call it as different services

`call_payments.py`:

```python
import requests

BASE = "https://localhost:8443"


def attempt(label: str, method: str, cert=None, verify="certs/ca.crt") -> None:
    try:
        response = requests.request(method, f"{BASE}/charges", json={"order_id": 9134},
                                    cert=cert, verify=verify, timeout=5)
        print(f"{label:42} {response.status_code} {response.text}")
    except requests.exceptions.ConnectionError as error:              # includes TLS handshake failures
        print(f"{label:42} connection refused during TLS: {type(error).__name__}")


orders = ("certs/orders-service.crt", "certs/orders-service.key")
reports = ("certs/reports-service.crt", "certs/reports-service.key")
evil = ("certs/evil.crt", "certs/evil.key")

attempt("no client certificate", "POST")
attempt("orders-service creates a charge", "POST", cert=orders)
attempt("reports-service creates a charge", "POST", cert=reports)
attempt("reports-service lists charges", "GET", cert=reports)
attempt("'orders-service' signed by another CA", "POST", cert=evil)
attempt("client that does not trust our CA", "POST", cert=orders, verify=True)
```

```bash
$ python call_payments.py
```

Expected results, and what each one teaches:

| Attempt | Result | Lesson |
| --- | --- | --- |
| No client certificate | Handshake fails | The server **requires** a client identity |
| orders-service POST | 200 | Authenticated **and** authorised |
| reports-service POST | 403 | Authenticated, but **not authorised** for this action |
| reports-service GET | 200 | Least privilege: read-only access |
| "orders-service" from another CA | Handshake fails | A name means nothing without a signature from a **trusted** CA |
| Client using public CAs only (`verify=True`) | Handshake fails on the client side | The client verifies the **server** too — that is the "mutual" in mTLS |

Inspect a handshake yourself:

```bash
$ openssl s_client -connect localhost:8443 -cert certs/orders-service.crt -key certs/orders-service.key -CAfile certs/ca.crt </dev/null | head -20
```

## Record your results

| Experiment | Result |
| --- | --- |
| Claims in Asha's access token (`aud`, `azp`, `exp` − `iat`) | |
| Token exchange without the PKCE verifier | |
| Service token on `/me/courses` | |
| Edited-payload token | |
| `alg=none` token | |
| Original token after 5+ minutes | |
| mTLS: each of the six attempts | |

### Questions for your report

1. Why does the API check `aud` and `azp`, not just the signature? Give an attack that each check prevents.
2. What exactly would an attacker gain by stealing the authorisation code in Step 4, with and without PKCE?
3. Access tokens here live 5 minutes. What are the costs of making them 24 hours instead?
4. The payments server trusts the certificate's common name. Why do real systems prefer SPIFFE URIs in the SAN, short lifetimes and automatic rotation?
5. In Part B, how would the payments service also learn **which student** the orders service is acting for? (Hint: combine mTLS with a token — see token exchange.)
6. What would you need to change to run this setup in production (secrets, hostnames, TLS for Keycloak itself, key storage)?

## Clean up

```bash
$ docker compose down -v
```

Stop `uvicorn` and `payments_server.py` with Ctrl+C, and delete the `certs` folder and `access_token.txt`.

## Extension challenges

1. **Refresh tokens:** extend `login.py` to save the refresh token and get a new access token when the API returns 401 for an expired token. Then enable refresh token rotation in Keycloak and observe that an old refresh token stops working.
2. **Roles:** create a realm role `educator`, assign it to a new user, map it into the token, and protect a `/batches/204/attendance` endpoint with it — plus an object-level check that the educator teaches batch 204.
3. **Logout:** call the `end_session_endpoint` and check what happens to the access token you already hold (and why).
4. **Revocation list:** add a revoked-certificate set to the payments server and reject `reports-service` even though its certificate is valid.
5. **Service mesh:** deploy two services to a local Kubernetes cluster (kind or minikube) with Linkerd and see mTLS enabled with no code changes.

## Key takeaways

- Public clients use the authorisation code flow with PKCE; services use client credentials.
- Resource servers must check signature, algorithm, issuer, audience, expiry — and then which client and user is calling.
- Tampered, unsigned and expired tokens are rejected only if you validate properly.
- mTLS proves both sides' identities using certificates from a CA you trust; names without trusted signatures mean nothing.
- Authentication is not authorisation: an identified caller still needs permission for each action.

**Next module:** Module 9 puts everything together in classic interview case studies, starting with [the interview framework](/notes/system-design/interview-framework/) — a URL shortener, a chat app, a social feed, video streaming and ride-hailing.
