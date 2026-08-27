# Mepstra Inventory & BOM Management Tool

Full-stack inventory & BOM management system for panel manufacturing: stock receipt, inventory
master, BOM upload, BOM-vs-stock check, auto purchase recommendation, project allocation, live
dashboard, and PDF/Excel reporting — all branded with the MEPSTRA wordmark.

- **Frontend**: React + Vite, Material UI, React Query, Axios, Recharts
- **Backend**: FastAPI, SQLAlchemy, Pydantic, APScheduler
- **Database**: MySQL (SQLite also supported for zero-setup local dev)
- **Auth**: JWT with role-based access control (Super Admin, Admin, Store Manager, Purchase, Production)

Only the **Super Admin** can register new users — there is no public sign-up page.

## 0. If installs hang or fail with SSL/certificate errors (Norton users)

On this machine, `npm install` hung silently and `pip install` may hit the same issue, because
**Norton Antivirus's "Web/Mail Shield"** intercepts HTTPS traffic with its own root certificate,
which Node/Python don't trust by default (`UNABLE_TO_VERIFY_LEAF_SIGNATURE`). This was fixed for
npm by exporting Norton's root cert and pointing Node at it:

```powershell
$certsDir = "$env:USERPROFILE\.certs"   # already created; norton-root-ca.pem already exported there
[Environment]::SetEnvironmentVariable("NODE_EXTRA_CA_CERTS", "$certsDir\norton-root-ca.pem", "User")
```

This is a permanent **User**-level environment variable, so new terminals will pick it up
automatically — no need to re-run it. If `pip install` later fails with a similar SSL error, the
fix is the same idea for Python:

```powershell
pip install --cert "$env:USERPROFILE\.certs\norton-root-ca.pem" -r requirements.txt
# or set: $env:PIP_CERT = "$env:USERPROFILE\.certs\norton-root-ca.pem"
```

If the same interception blocks the **Local Purchase** AI extraction call at runtime (not just
installs), the backend auto-trusts a combined cert bundle at `backend/certs/combined_ca_bundle.pem`
if present — no code changes needed, just generate that file with your AV's exported root cert
appended to a standard `certifi` bundle.

## 1. Prerequisites

Install these if you don't already have them:

- **Python 3.11+** — https://www.python.org/downloads/ (check "Add Python to PATH" during install)
- **MySQL 8** — https://dev.mysql.com/downloads/installer/ (or use XAMPP/WAMP which bundle MySQL)
- **Node.js 18+** — already detected on this machine (`node -v`, `npm -v`)

## 2. Backend setup

```bash
cd backend
python -m venv venv

# Activate the virtual environment
venv\Scripts\activate          # Windows PowerShell / cmd
# source venv/bin/activate     # macOS/Linux

pip install -r requirements.txt
```

Create the MySQL database (using the MySQL CLI, MySQL Workbench, or phpMyAdmin):

```sql
CREATE DATABASE mepstra_inventory CHARACTER SET utf8mb4;
```

Copy the environment template and fill in your MySQL credentials:

```bash
copy .env.example .env        # Windows
# cp .env.example .env        # macOS/Linux
```

Edit `.env` and set `DATABASE_URL`, e.g.:

```
DATABASE_URL=mysql+pymysql://root:yourpassword@localhost:3306/mepstra_inventory
```

> **No MySQL yet?** For a zero-setup trial, comment out the MySQL line and use SQLite instead:
> `DATABASE_URL=sqlite:///./mepstra_inventory.db`

Optional — only needed for the **Local Purchase** page's "photo of a handwritten bill" AI extraction
feature: get a free Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey) and
set it in `.env`:

```
GEMINI_API_KEY=your-key-here
```

Everything else works without it; that one feature just returns a clear error until it's set.

Create tables and the first Super Admin account:

```bash
python -m app.seed
```

This prints the Super Admin email/password (defaults to `admin@mepstra.com` / `Mepstra@123` —
**change this password immediately after first login**, or set `SUPER_ADMIN_EMAIL` /
`SUPER_ADMIN_PASSWORD` in `.env` before running the seed script).

Optionally load demo data to test the full flow (inventory with a mix of Available/Shortage/Out
of Stock items, two BOMs with auto-generated purchase requisitions, a purchase order, a project
allocation, and low-stock alerts), plus one extra login per role:

```bash
python -m app.seed_demo_data
```

This creates `admin.demo@mepstra.com`, `store.demo@mepstra.com`, `purchase.demo@mepstra.com`, and
`production.demo@mepstra.com`, all with password `Demo@123`. Safe to re-run — it skips anything
that already exists.

Start the API server:

```bash
uvicorn app.main:app --reload
```

The API is now running at `http://localhost:8000`. Interactive API docs: `http://localhost:8000/docs`.

## 3. Frontend setup

```bash
cd frontend
npm install
copy .env.example .env        # Windows; cp on macOS/Linux
npm run dev
```

Open `http://localhost:5174` and log in with the Super Admin credentials from the seed step.

## 4. Day-to-day workflow

1. **Super Admin** logs in → goes to **Users** → registers Admin / Store Manager / Purchase /
   Production accounts.
2. **Store Manager** sets up **Locations** and **Inventory Master** items, records goods receipt
   via **Stock In/Out**.
3. **Production** uploads a BOM (Excel/CSV with columns `Item Code`, `Item Description`,
   `Required Qty`) on the **BOM Check** page — the system compares it against live stock and
   flags Available / Shortage / Out of Stock.
4. Shortages automatically appear under **Purchase → Auto Purchase Recommendation**. **Purchase**
   raises a Purchase Order; marking it **Received** adds the stock back into inventory.
5. **Store Manager** allocates stock to a **Project**, which reduces inventory and logs a ledger
   entry.
6. For informal, off-record buying, **Local Purchase** lets Store Manager/Purchase snap a photo of a
   handwritten vendor bill — Gemini AI reads the vendor, date, and line items, which are reviewed
   and confirmed to add stock instantly (requires `GEMINI_API_KEY`, see backend setup).
7. The **Dashboard** and **Reports** pages give live totals, a stock-status donut chart, low-stock
   alerts, and downloadable MEPSTRA-branded PDF/Excel reports.

A background job (APScheduler, every 15 minutes by default — see `LOW_STOCK_SCAN_INTERVAL_MINUTES`
in `.env`) scans inventory and raises in-app low-stock/out-of-stock alerts shown in the navbar bell.

## 5. Role permissions

| Role | Permissions |
|---|---|
| Super Admin | Everything, plus user management |
| Admin | Everything except user management |
| Store Manager | Inventory CRUD, stock in/out, allocate to projects |
| Purchase | View inventory/recommendations, manage purchase orders |
| Production | Upload BOM, run BOM check, view allocations/inventory |

## 6. Project structure

```
backend/
  app/
    core/        # config, security (JWT/bcrypt), auth dependencies
    db/           # SQLAlchemy engine/session/base
    models/       # ORM models (users, inventory, bom, purchase, projects, alerts)
    schemas/      # Pydantic request/response models
    routers/      # FastAPI route modules (one per feature area)
    services/     # business logic (BOM check, allocation, reports, scheduler)
    seed.py       # creates first Super Admin + default location
    main.py       # FastAPI app entrypoint
  requirements.txt
  .env.example
frontend/
  src/
    api/          # Axios client + React Query hooks per module
    assets/Logo.jsx
    components/   # Layout (Navbar/Sidebar), shared widgets, charts
    context/      # AuthContext (JWT/session)
    pages/        # one folder per feature area
  package.json
  .env.example
```

## 7. Notes / known limitations

- Both sides have been runtime-verified end-to-end in this environment: frontend `npm install` /
  `npm run build` / `npm run dev` (served on `http://localhost:5173`), and backend venv setup,
  `pip install`, `python -m app.seed` (created all 14 tables in MySQL + the Super Admin), and
  `uvicorn app.main:app --reload` with a successful `/api/auth/login` call returning a JWT for
  `admin@mepstra.com`. Python 3.13 and MySQL 8.0 were found already installed on this machine
  (Python at `%LOCALAPPDATA%\Programs\Python\Python313`, MySQL service `MySQL80`) — just not on
  `PATH`, which is why earlier checks reported them missing.
- The MEPSTRA logo is a recreated SVG/CSS wordmark (no source logo file was available), matching
  the blue/green/orange palette from the original poster. Swap in a real logo file later by
  replacing `frontend/src/assets/Logo.jsx`.
