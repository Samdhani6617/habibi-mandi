# HABIBI ARABIAN MANDI — Full-Stack Restaurant Ordering & Reservation Platform

A production-ready restaurant website and REST API for **Habibi Arabian Mandi**, built with **React + Vite + Tailwind CSS + Framer Motion** on the frontend and **Python Flask + SQLAlchemy** (SQLite for local development, PostgreSQL-ready via `DATABASE_URL`) on the backend.

---

## Project Structure

```text
habibi/
├── .env.example                 # Environment variables template
├── README.md                    # Setup, admin, payment & deployment guide
├── backend/
│   ├── app.py                   # Flask application factory, CORS, rate-limiting, SPA fallback
│   ├── config.py                # Env-driven config (DB, secrets, uploads, payments)
│   ├── extensions.py            # SQLAlchemy & Flask-Limiter instances
│   ├── models.py                # Relational models (Users, Admins, Categories, FoodItems, Variants, Cart, Orders, Payments, Reservations, Reviews, Settings)
│   ├── auth.py                  # Scrypt password hashing & signed customer/admin bearer tokens
│   ├── seed.py                  # Idempotent DB initializer & exact menu seed from menu references
│   ├── routes/
│   │   ├── public.py            # Menu, categories, food details, reviews, contact, settings
│   │   ├── auth_routes.py       # Customer register/login/profile/forgot-reset password/addresses
│   │   ├── cart.py              # Persisted cart & backend subtotal/tax/delivery calculator
│   │   ├── orders.py            # Transactional order placement, idempotency, tracking, payments
│   │   ├── reservations.py      # Table reservations with duplicate/capacity checks
│   │   └── admin.py             # Protected admin KPIs, menu/variant CRUD, uploads, orders, settings
│   ├── static/images/           # Optimized food & dining room photography
│   └── tests/test_api.py        # Automated pytest verification suite
└── frontend/
    ├── index.html               # SEO meta tags & Playfair Display / Poppins typography
    ├── public/robots.txt        # Crawler rules
    ├── public/sitemap.xml       # Sitemap
    └── src/                     # React pages, contexts, Framer Motion animations & components
```

---

## Required Software

- **Python** 3.11+ (`pip`)
- **Node.js** 20+ LTS (`npm`)
- **PostgreSQL** 15+ (optional for production; SQLite is configured out of the box for local development)

---

## Installation & Setup

### 1. Configure Environment Variables

Copy `.env.example` to `.env` in the project root and set strong secrets:

```bash
cp .env.example .env
```

Important keys:
- `SECRET_KEY` and `ADMIN_TOKEN_SECRET`: Set long random strings in production.
- `DATABASE_URL`: Leave as `sqlite:///habibi_mandi.db` for local dev, or set `postgresql+psycopg2://user:pass@host:5432/habibi_mandi` for PostgreSQL.
- `INITIAL_ADMIN_EMAIL`, `INITIAL_ADMIN_USERNAME`, `INITIAL_ADMIN_PASSWORD`: Used once by `seed.py` when creating the initial admin account.

### 2. Backend Setup & Database Initialization

```bash
cd backend
pip install -r requirements.txt
# Optional for PostgreSQL production:
# pip install psycopg2-binary

# Initialize tables and seed the menu + initial admin account:
python seed.py
```

> **Note on Admin Setup**: `seed.py` reads `INITIAL_ADMIN_PASSWORD` from `.env`. If omitted during local setup, it generates a one-time random password and prints it once to the terminal. Never commit `.env` or real passwords to source control.

Start the Flask backend server:

```bash
python app.py
```

The API runs on `http://127.0.0.1:5000`.

### 3. Frontend Setup

```bash
cd frontend
npm install
npm run dev
```

The frontend dev server runs on `http://localhost:5173` and proxies `/api` and `/static` requests to `http://127.0.0.1:5000`.

For production builds:

```bash
cd frontend
npm run build
```

When `frontend/dist/` exists, `backend/app.py` can serve the built React application directly alongside `/api/*`.

---

## Menu Reference & Admin Verification Queue

All dishes and prices seeded in `backend/seed.py` were extracted directly from the three supplied menu photographs without inventing names or prices and without copying external phone numbers, branding, or QR codes.

Where multiple photographs list different pack structures or prices for similar Biryani items (3-pack Photo 2 vs 4-pack Photo 3), or where print glare/typos appear, dishes are preserved separately and flagged with `needs_admin_verification = True`. Administrators can review, edit, enable/disable, or mark them verified in **Admin Dashboard -> Menu & Verification -> Filter Flagged Items**.

---

## Payment Configuration

- **Cash on Delivery** and **Pay at Restaurant** work immediately when enabled in **Admin Dashboard -> Settings**.
- **Online Payment** defaults to **Test Mode** (`PAYMENT_MODE=test`) and is disabled until enabled by an administrator.
- To activate **Live Online Payments** (e.g., Razorpay/Stripe):
  1. Set `PAYMENT_MODE=live`, `PAYMENT_KEY_ID`, `PAYMENT_KEY_SECRET`, and `PAYMENT_WEBHOOK_SECRET` in `.env`.
  2. Enable Online Payment in **Admin Dashboard -> Settings**.
  3. Wire your provider's order-creation & signature-verification SDK into `backend/routes/orders.py`.

---

## Deployment Preparation

The frontend and backend are prepared for separate Vercel, Render, and Railway deployments.
No public deployment is performed by this repository setup.

### Render backend with PostgreSQL

Configure the Render web service with:

- **Root Directory:** `backend`
- **Build Command:** `pip install -r requirements.txt`
- **Pre-Deploy Command:** `python init_db.py`
- **Start Command:** `gunicorn --bind 0.0.0.0:$PORT --workers 2 --threads 4 app:app`
- **Health Check Path:** `/api/health`

Set these variables in the Render service environment, using the PostgreSQL
internal connection URL provided by Render and keeping secret values out of Git:

```text
FLASK_ENV=production
DATABASE_URL=<Render PostgreSQL internal connection URL>
SECRET_KEY=<set a strong secret in Render>
ADMIN_TOKEN_SECRET=<set a different strong secret in Render>
CORS_ORIGINS=https://<your-frontend-domain>
```

`init_db.py` imports the ORM models and runs `db.create_all()` before the new
service version starts. This creates missing tables without dropping tables or
deleting existing rows; it does not alter existing table definitions. Use
versioned migrations for future schema changes. The command creates schema
only—it does not seed categories, menu items, or an admin account. Check the
database contents before running `seed.py`; seeding is a separate, deliberate
operation and should not be configured as the recurring start command.

### Railway backend with persistent SQLite

Configure the Railway service root directory as `backend/` and attach a persistent volume
mounted at `/data`. Set these service variables (do not put them in source control):

```text
FLASK_ENV=production
DATABASE_URL=sqlite:////data/habibi_mandi.db
UPLOAD_FOLDER=/data/uploads
CORS_ORIGINS=https://<your-vercel-domain>
SECRET_KEY=<strong-random-secret>
ADMIN_TOKEN_SECRET=<different-strong-random-secret>
```

Railway's `PORT` is used by the existing Gunicorn start command. The API health endpoint is
`https://<railway-domain>/api/health`. Keep the Railway service at one replica when using
SQLite on a single volume.

The local database file is intentionally ignored by Git and must not be committed. To put its
existing records on the Railway volume, first transfer a private copy of
`backend/habibi_mandi.db` to a secure location accessible to a one-time process with the
volume mounted. Then run the non-destructive initializer with that copy as `--source` and
`/data/habibi_mandi.db` as `--target`. For example:

```bash
python initialize_sqlite_volume.py --source <private-staged-database-file> --target /data/habibi_mandi.db
```

The initializer checks the source, copies through a temporary file, verifies SQLite integrity
and every application-table count, and publishes the result only if the destination does not
already exist. It never writes to the source or overwrites an existing destination. Save the
printed table-count report. Do not start the app against an empty volume before initializing
the database. The source database transfer to Railway is a manual prerequisite; do not commit
the database or credentials to accomplish it.

### Vercel frontend

Set the Vercel project root directory to `frontend/`; `vercel.json` configures the Vite
production build, `dist` output, and SPA route fallback. Set this environment variable for
Production (and Preview if required):

```text
VITE_API_BASE_URL=https://<railway-domain>/api
```

Set Railway's `CORS_ORIGINS` to the exact deployed Vercel origin (scheme and hostname, with
no path). Then deploy only after the backend has its persistent volume and database.

Run these commands only after Vercel CLI login:

```bash
cd frontend
npm.cmd install
npm.cmd run build
vercel login
vercel
```

## Testing

Run the automated backend API test suite:

```bash
cd backend
python -m pytest -v
```

---

## Production Deployment & Backup Guidance

1. Run Flask behind a production WSGI server (`gunicorn -w 4 -b 0.0.0.0:5000 app:app`) behind Nginx/Caddy with HTTPS enabled.
2. Use managed **PostgreSQL** via `DATABASE_URL` and schedule daily `pg_dump` backups to encrypted off-site storage.
3. For SQLite local/small deployments, run scheduled file snapshots via `sqlite3 habibi_mandi.db ".backup 'backup.db'"`.
4. Reuse `/api/*` endpoints directly for a future **Flutter Android** client—customer auth, menu variants, persistent cart, checkout, order tracking, and reservations all share the same REST API and database.
