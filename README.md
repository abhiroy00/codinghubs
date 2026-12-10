# Coding Hubs School of AI — React + DRF

Full rewrite of the original static HTML site as:

- **`backend/`** — Django + Django REST Framework. See `backend/requirements.txt` for the supported dependency range. JWT auth, course catalog,
  lead capture, and Razorpay-powered course enrollment payments.
- **`frontend/`** — React 19 + Vite + TypeScript. Home/FAQ/Policies are
  pixel-matched to the original marketing site; `/free-session` is a separate
  ported landing page with its own scoped design.

**Live deployment:** every push to `main` auto-deploys to AWS via GitHub Actions
(Docker images on ECR, running on a single EC2 instance, no SSH / no standing
AWS credentials in CI). See [DEPLOY.md](DEPLOY.md) for the infrastructure
details and what's left before going live with real payments.

## Running it locally

The engineering academy adds `/learn/`, course-scoped lesson workspaces and `/visual-lab/` while preserving existing interview-preparation and commerce pages. Research/PDF tools are available under the custom admin's Learning platform section. See [academy implementation and setup](docs/academy-implementation.md) for migrations, non-publishing seeds, worker configuration, validation and remaining release requirements. Roadmap entries are not claims that every lesson is already authored or reviewed.

**Backend** (Django, port 8000; run from the repository root in PowerShell):

```powershell
# First-time setup only. Use the Python version configured for this repository.
py -3.14 -m venv backend/.venv
backend\.venv\Scripts\python.exe -m pip install -r backend/requirements.txt

# Start the isolated development PostgreSQL service (Docker required).
docker compose -p codinghubs-dev -f docker-compose.dev.yml up -d --wait
$env:DATABASE_URL = 'postgresql://codinghubs_dev:codinghubs_local@127.0.0.1:5433/codinghubs_dev'
$env:DEBUG = 'true'
Set-Location backend
.venv\Scripts\python.exe manage.py migrate
.venv\Scripts\python.exe manage.py seed_courses # optional; seeds placeholder priced catalog courses
.venv\Scripts\python.exe manage.py createsuperuser # optional; staff access only
.venv\Scripts\python.exe manage.py runserver 127.0.0.1:8000
```

The PostgreSQL service binds to loopback and uses a separate development volume. Its credentials above are local-only. To use SQLite instead, omit `DATABASE_URL`; review pending migrations before applying them to any database with existing data. LMS sign-in and learning do not need Razorpay credentials; configure test keys only when specifically testing checkout. See [the backend setup guide](docs/coding-hub-learn-backend.md) for details.

**Frontend** (Vite, port 5173, proxies `/api` to the backend):

```bash
cd frontend
npm ci
npm run dev
```

Open http://localhost:5173.

Open `/lms/` on the same development server for the signed-in student portal. See the [student web guide](docs/coding-hub-learn-student-web.md) for the course pilot.

**Admin panel** (Vite, port 5174; run the backend at `127.0.0.1:8000` in another terminal):

```powershell
cd admin-panel
npm install
npm run dev
```

Open http://localhost:5174/admin-panel/ and sign in with a Django staff account.

## Tutor bookings

The public **Book a Tutor** page saves requests in Django and the custom admin panel lists and updates them under **Tutor Bookings**. Tutor profiles are managed in Django admin (`/admin/tutors/tutor/`); add verified tutor details and activate the profile before it appears publicly. No sample identities are created. Bookings start as **Pending** and are online-only because the project has no configured in-person availability.

Apply the schema with `python manage.py migrate` in `backend/`. Email notifications are not configured; bookings are persisted and visible to staff without email setup.

## Course enrollment enquiries

“Enrollment options” on course detail pages opens a contact form with the current course preselected. Learners can provide their name, mobile, email and preferred course, plus optional education and WhatsApp consent. The form saves an expert lead through `/api/leads/` for the admissions team; it works without login and after a previous demo registration. Confirmation means the enquiry was saved. Existing paid checkout at `/enroll/:slug` is separate and remains unchanged.

The welcome offer uses a two-column popup with name, email and WhatsApp fields, saving the selected campaign with the enquiry. Manage it under **Course Offers** in the admin panel; a countdown appears only when an end date and **Show countdown** are configured. Apply `python manage.py migrate` to switch the existing default 20% offer from a bar to this popup. Coupon delivery by WhatsApp or email still requires admissions follow-up; the form confirms that the request was saved.

## Razorpay setup (required for payments to work)

1. Create a [Razorpay](https://dashboard.razorpay.com/) account, switch to **Test Mode**.
2. Copy the test **Key ID** and **Key Secret** into `backend/.env`:
   ```
   RAZORPAY_KEY_ID=rzp_test_...
   RAZORPAY_KEY_SECRET=...
   ```
3. Put the same Key ID in `frontend/.env` as `VITE_RAZORPAY_KEY_ID`.
4. For the webhook fallback (`/api/payments/webhook/`): in the Razorpay dashboard,
   add a webhook pointing at `https://<your-domain>/api/payments/webhook/` for the
   `payment.captured` and `order.paid` events, and put its signing secret in
   `RAZORPAY_WEBHOOK_SECRET`. Locally you can skip this — the browser-side
   `/api/payments/verify/` call is enough to test the flow end to end with a
   [Razorpay test card](https://razorpay.com/docs/payments/payments/test-card-upi-details/).

## Before going live

- **Course prices are placeholders.** `seed_courses` filled in guessed prices
  (`₹9,999` default, a few flagship courses priced off the old "Compare
  programs" numbers). Correct every `Course.price` in Django admin
  (`/admin/courses/course/`) before accepting real payments.
- Set a real `SECRET_KEY`, `DEBUG=False`, and real `ALLOWED_HOSTS` /
  `CORS_ALLOWED_ORIGINS` in `backend/.env` for production.
- Switch Razorpay from test to live keys.
- The `free-session/` Google Ads landing page was **not** ported in this pass
  (flagged as a follow-up in the plan) — it still works standalone as a static
  page if you need it meanwhile.

## What's new vs. the old static site

- Real student accounts (register/login, JWT) with a `/dashboard` showing
  enrollment + payment status.
- Course enrollment is now a real paid transaction (Razorpay Checkout →
  signature-verified server-side → webhook fallback), not just a WhatsApp lead.
- The "Talk to an expert" / "Free demo" modal still opens WhatsApp *and* now
  also stores the lead in the database (visible in Django admin).
- Course/category content (the "Our programs" and "Compare programs" sections)
  now comes from the database instead of being hardcoded in JS.

## Location landing pages (`/locations/`)

`/locations/` plus 18 locality pages (`/locations/ai-course-in-<area>/`) target
AI-course searches across Delhi NCR. Each page is a long guide (4,000+ editorial
words) written separately per locality in `frontend/src/locations/content/`;
shared layout lives in `LocationView.tsx`, the list of locations/menu data in
`registry.ts`. The official head-office address is used everywhere and no local
branches are claimed.

- `npm run build` also prerenders every location page to static HTML
  (`scripts/prerender.mjs`, using `src/entry-server.tsx`), writes
  `dist/sitemap.xml`, and the SPA takes over in the browser.
- `npm run validate:locations` (run in CI) checks all 18 pages: word count,
  one `<h1>`, unique title/description/canonical, head-office address, logo,
  JSON-LD, internal links, sitemap, banned phrases and cross-page phrase overlap.
- Logo for these pages: `frontend/public/assets/coding-hubs-school-of-ai-logo*.jpeg`.
- No prices are shown anywhere on the site (home, program pages, checkout, dashboard).


## Blog and case studies

Managed from the admin panel; published content appears at `/blog` and `/case-studies` with server-rendered, SEO-ready HTML.
See "Blog and case studies (CMS)" in [DEPLOY.md](DEPLOY.md) for setup (TinyMCE key, images, scheduling, deployment).


## Projects and project guides

Projects and step-by-step guides are managed from `/admin-panel/` and published at `/projects` and `/project-guides` with server-rendered HTML. Private files use authorized, expiring resource links. Store, cart, checkout and store order history are retired; course enrollment payments remain available. See [Store retirement](docs/store-retirement.md) and [DEPLOY.md](DEPLOY.md).


## Accounts, sessions and personal data

- **Sessions.** Login returns a 30-minute access token and a 7-day refresh token. Refresh tokens rotate on every refresh
  and the old one is blacklisted (`token_blacklist` app), so a stolen token cannot be replayed. `POST /api/auth/logout/`
  blacklists the refresh token; changing a password as staff does the same for every session. Frontend logout calls this
  endpoint before clearing local tokens.
- **Password reset.** `POST /api/auth/password-reset/` (5 requests/hour per IP) emails a one-time link;
  `POST /api/auth/password-reset/confirm/` sets the new password. The UI is at `/forgot-password` and `/reset-password`.
  Links use `SITE_URL`; without SMTP configured the email is printed to the backend log.
- **Data export and deletion.** `GET /api/auth/me/export/` returns the signed-in customer's profile, enrolments, learning
  progress, certificates and AI history as JSON (the "Download my data" button on `/my-account`).
  `POST /api/auth/me/delete/` with `{password}` permanently deletes the account, learning data, AI history and resumes.
  Orders are retained without personal identifiers for accounting, as the UI and privacy policy explain.
- **Throttling.** DRF throttles use the `CACHES` backend. Production uses a file cache (default `backend/.cache`) so all
  Gunicorn workers share counters; tests use `LocMemCache`. On a multi-host deployment point `CACHE_BACKEND` at Redis.
