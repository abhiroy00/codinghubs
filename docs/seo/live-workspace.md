# Live SEO workspace

The user requested moving the localhost SEO platform onto their existing website. Target: **https://codinghubs.in/seo/**. The admin panel includes a canonical link. Public website routes and the existing website database remain separate.

## Capacity and deployment

Actual existing host inspection: Linux x86_64, about 909 MiB RAM, 199 MiB available RAM, 1,507 MiB free swap and 11 GiB available disk. No new instance, subscription, domain or paid provider is provisioned. The app is capped at 384 MiB RAM/768 MiB combined memory+swap and 0.35 CPU; its own PostgreSQL/pgvector database is capped at 96 MiB/192 MiB combined and 0.15 CPU. One embedded durable worker avoids a second heavy Python process.

The SEO image is distributed as a checksummed public GitHub release asset, not an additional ECR image or paid storage dependency. It contains public code/dependencies only; runtime credentials, original exports, database state and models are excluded. [GitHub documents release-asset limits and unmetered total release size/bandwidth](https://docs.github.com/en/repositories/releasing-projects-on-github/about-releases). Each runtime asset is constrained below 2 GB. Existing website hosting/billing remain outside the app's meter and are not represented as zero-cost savings.

The hosted profile uses deterministic analysis and lexical retrieval; it does not load Ollama or Chrome on this small server. Manual ChatGPT exchange and measured-data analysis remain available. Local inference, local embeddings and browser lab audits continue to be available in the desktop installation. The UI/API identify unavailable hosted capabilities rather than simulating success.

Production compose uses `network_mode: container:FRONTEND_ID`: API port 8765 and database port 55432 bind only to loopback in the existing frontend's network namespace. Only nginx's existing HTTPS listener is public. `/seo/` strips the prefix before forwarding; uvicorn's `--root-path /seo` supplies the ASGI root. Asset/API/download URLs preserve that prefix. See [FastAPI's proxy guidance](https://fastapi.tiangolo.com/advanced/behind-a-proxy/).

Every website release recreates these two dedicated services against the current frontend namespace. The separate database and private application state persist under `/opt/codinghubs/seo/`. The deploy script preserves generated database credentials and takes a verified private dump before subsequent migrations. Existing website backups and record-preservation checks remain enabled.

## Identity and credentials

Public first-owner setup is disabled even when the database is empty. The startup CLI initializes owner `nishant` privately before serving requests. Cookies are Secure, HttpOnly, SameSite=Strict and scoped to `/seo`; CSRF, exact host/origin checks, password throttling, bounded verification concurrency, chunked-body limits and tenant ownership checks apply. The service is marked noindex and authenticated responses are no-store.

The deployment-owner RSA public key is committed; its private key is never committed. The existing main-only diagnostics workflow can return the initial owner credential record only as RSA-OAEP-SHA256 ciphertext. The operator decrypts it into a local mode-600 credential file. No plaintext password is written to public Actions logs or PRs. Changing the owner password retires the server's initial credential record; later deploys never reset an existing owner.

The hosted password is separate from the desktop password. Google Web OAuth credentials remain owner-supplied; the hosted callback is `https://codinghubs.in/seo/api/google/callback`. No Google authorization is fabricated. Server-side source editing is disabled by the empty registered-repository allowlist; use the desktop's reviewed source workflow.

## Verification and recovery

PR gates include native unit/build checks and a real Docker/PostgreSQL fixture using the production memory and namespace settings. It checks closed public bootstrap, secure scoped cookies, real authenticated CSV import and a twenty-agent run with 723 explicitly synthetic fixture queries. This fixture is disposable and never seeds production.

After deployment, verify `/seo/api/health` reports the exact release SHA and hosted/PostgreSQL mode, unauthenticated `/seo/api/sites` returns 401, assets load, and owner login/import/analysis work. Reimport the owner's actual GSC export and carry active knowledge documents over authenticated HTTPS. Reports are regenerated from those real sources; this is not a claim that all historical local job/session/source-code state was cloned.

The existing AWS role trusts main. A feature-ref diagnostic was rejected by AWS; the read-only diagnostics change was reviewed/merged to main instead of broadening that trust policy. The first hosted Docker build exposed an unavailable previously unverified uv base-image tag; it was replaced with the official Python 3.13 image and the pinned uv package. Failed checks remain release blockers.

Rollback: preserve SEO data and backups; restore the last healthy dedicated image/config if the new SEO service fails. Never reset or down-migrate either database. Removing the `/seo/` proxy route can withdraw access while retaining the private state. Existing website recovery remains its established previous-image procedure. Live run IDs, screenshots and private migration/test evidence are recorded during final verification; this document alone is not proof of deployment success.
