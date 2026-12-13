# Sweety — Blood Glucose Tracker

Sweety is a full-stack blood glucose logbook and clinical reporting application for diabetes patients and their assigned doctors. Patients can record up to 4 readings per day across meal-based time slots, filter their logbook, and view Daily, Month-to-date, Monthly, Last-15-day, and Last-30-day reports. Doctors can log in to search their assigned patients and inspect their clinical summaries, trend charts, and reading history.

---

## Tech Stack

- **Backend:** Node.js 22, Express 5, TypeScript, Zod, `bcrypt`, JSON Web Tokens (JWT)
- **Database:** PostgreSQL 16 + Prisma ORM 7 (`@prisma/adapter-pg`)
- **Caching & Jobs:** Redis 7 (`ioredis`) + BullMQ (scheduled daily reminder worker)
- **Frontend:** React 19, React Router 7, Vite 8, TypeScript, Recharts, Sonner
- **Testing:** Vitest + Supertest (backend integration), Vitest + React Testing Library (frontend form tests)
- **Containers:** Docker & Docker Compose

---

## What Was Built

### Core Requirements
- **Authentication & User Isolation:**
  - Sign up (`name`, `email`, `password` hashed with `bcrypt`) and log in (`POST /api/auth/register`, `POST /api/auth/login`).
  - Role-based JWT authentication (`PATIENT` and `DOCTOR`); patients only access their own readings.
- **Readings CRUD & Validation Rules:**
  - Add, view, edit, and delete readings (`date`, `slot`, `value` in `mg/dl`) across the 4 slots:
    `Morning (fasting)`, `After breakfast`, `After lunch`, `After dinner`.
  - Enforced on both client and server with clear UI messages:
    - Required value → `"Please enter a glucose value."`
    - Whole number `40–600` → `"Value must be between 40 and 600 mg/dl."`
    - One reading per slot per day → `"You already have an <slot> reading for this date."`
    - Maximum 4 readings per day → `"You can add only 4 readings per day."`
    - No future dates → `"Date cannot be in the future."`
- **Reports (Daily, Month-to-Date, Monthly):**
  - Displays **Highest**, **Lowest**, **Average** (rounded to 1 decimal place), and **Count**, with friendly empty states.
  - **Daily** report also displays the 4-slot daily schedule checklist.

### Bonus Features Included
- **Pagination & Filters:** `GET /api/readings?page=1&limit=20` (UI paginates at 10 rows/page) with filters for specific date, month, last 15/30 days, and glucose status (`In range`, `Elevated`, `Low`).
- **Interactive Charts:** Recharts area/line chart with formatted dates, `70–140 mg/dl` target band, and range switcher (**Last 15 days**, **Last 30 days**, **Previous month**, **Month-to-date**).
- **Redis Report Caching:** Report endpoints cache results per `(userId, date)` (`X-Cache: HIT/MISS`) and invalidate automatically when any reading is added, edited, or deleted.
- **BullMQ Daily Reminder Worker:** Scheduled daily job (`0 20 * * *`) logging reminders for patients with fewer than 4 readings today (`pnpm worker`).
- **Doctor Role & Portal:** Dedicated `/doctor` view with a scrollable, searchable patient directory sidebar (supports 100+ patients) and read-only access to assigned patients' reports and reading logbooks.
- **Frontend Tests:** React Testing Library tests covering `ReadingForm` validation, create, and edit flows.
- **Docker Compose:** Full-stack `docker-compose.yml` (`db`, `redis`, `server`, `client`).

---

## Project Structure

```text
├── client/                  # React + Vite + TypeScript frontend
│   ├── public/              # Brand logo SVG
│   └── src/
│       ├── components/      # AuthForm, Navbar, ProtectedRoute, ReadingForm, ReportsSection, ReadingsTable, DoctorPortal
│       ├── context/         # AuthContext & AuthProvider
│       └── pages/           # LoginPage (/login), PatientDashboardPage (/dashboard), DoctorDashboardPage (/doctor)
├── server/                  # Node.js + Express + Prisma backend
│   ├── prisma/              # schema.prisma, migrations/, seed.ts (5 patients, 90 days of data)
│   ├── src/
│   │   ├── constants/       # Canonical reading slot mappings
│   │   ├── jobs/            # BullMQ reminderQueue & reminderService
│   │   ├── lib/             # prisma, redis, readingValidation, readingQuery, reportUtils, reportService, dateUtils, errors
│   │   ├── middleware/      # JWT requireAuth, requireRole, centralized errorHandler
│   │   └── routes/          # auth, readings, reports, doctor
│   └── tests/               # Vitest + Supertest integration test suite
├── docker-compose.yml       # PostgreSQL, Redis, server, client
└── .env.example             # Environment variable template
```

---

## Local Setup & Running the App

### Prerequisites
- **Node.js 22+**
- **pnpm** (`npm install -g pnpm`)
- **Docker** (recommended for PostgreSQL & Redis) — or local PostgreSQL 16 + Redis 7 instances

---

### Option A: Local Development (Recommended for Testing & Coding)

#### 1. Clone & Configure Environment
```bash
git clone <your-repo-url>
cd Kenpath-assignment
cp .env.example server/.env
```
*(On Windows PowerShell: `Copy-Item .env.example server\.env`)*

Default `server/.env` values work directly with `docker-compose.yml`.

#### 2. Start PostgreSQL & Redis
```bash
docker compose up -d db redis
```

#### 3. Set Up Backend, Database & Seed Data
```bash
cd server
pnpm install
pnpm prisma:generate
pnpm prisma:migrate
pnpm seed
```

#### Demo Credentials (Created by `pnpm seed`)

| Role | Email | Password |
| --- | --- | --- |
| **Doctor** | `doctor@sweety.app` | `Password123!` |
| **Patient (Demo)** | `demo@sweety.app` | `Password123!` |
| **Patient** | `aarav.mehta@sweety.app` | `Password123!` |
| **Patient** | `priya.menon@sweety.app` | `Password123!` |
| **Patient** | `rohan.kapoor@sweety.app` | `Password123!` |
| **Patient** | `ananya.iyer@sweety.app` | `Password123!` |

*(All 5 patients are assigned to `doctor@sweety.app` with 1,380 readings spanning the last 90 days.)*

#### 4. Install Frontend Dependencies
```bash
cd ../client
pnpm install
```

#### 5. Run the App
Open **two terminals** (and an optional third for the BullMQ worker):

- **Terminal 1 — Backend API (`http://localhost:3000`):**
  ```bash
  cd server
  pnpm dev
  ```
- **Terminal 2 — Frontend Client (`http://localhost:5173`):**
  ```bash
  cd client
  pnpm dev
  ```
- **Terminal 3 (Optional) — BullMQ Daily Reminder Worker:**
  ```bash
  cd server
  pnpm worker
  ```

Open **`http://localhost:5173`** in your browser. On the login page, click **"Use demo patient"** or **"Use demo doctor"** to sign in immediately.

---

### Option B: Run Everything with One Docker Command

To build and start **PostgreSQL, Redis, API server (`:3000`), BullMQ reminder worker, and the React client (`:8080`)** with a single command:
```bash
docker compose up --build
```
Then open **`http://localhost:8080`**.

*(To seed the Docker database on first boot: `docker compose exec server pnpm seed`.)*

---

## Running Tests & Checks

### Backend (`server/` — 6 test files, 15 tests)
```bash
cd server
npx tsc --noEmit
pnpm test
```
Covers:
- `auth.test.ts` — registration, `bcrypt` hashing, duplicate email rejection, login, `/me`
- `readings.test.ts` — all 5 validation rules, CRUD, pagination, user isolation, month/status filters
- `reports.test.ts` — Daily, Month-to-date, Monthly (including leap years & year boundaries), 15d/30d, 1-decimal rounding
- `cache.test.ts` — Redis `X-Cache: MISS` → `HIT` → invalidation on mutation
- `reminders.test.ts` — BullMQ reminder query for `< 4` readings/day
- `doctor.test.ts` — doctor patient search, assigned reports/readings, `403` enforcement

### Frontend (`client/` — 5 tests + lint + build)
```bash
cd client
pnpm test
pnpm lint
pnpm build
```

---

## API Reference

| Method | Endpoint | Auth / Role | Description |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public | Register user (`bcrypt`-hashed password) |
| `POST` | `/api/auth/login` | Public | Log in and receive JWT |
| `GET` | `/api/auth/me` | Authenticated | Get current user profile |
| `GET` | `/api/readings` | Patient | Paginated & filtered readings (`page`, `limit`, `date`, `month`, `range`, `status`) |
| `POST` | `/api/readings` | Patient | Create reading (enforces all 5 validation rules, clears report cache) |
| `PUT` | `/api/readings/:id` | Patient | Update own reading (clears report cache) |
| `DELETE` | `/api/readings/:id` | Patient | Delete own reading (clears report cache) |
| `GET` | `/api/reports?date=YYYY-MM-DD` | Patient | Daily, MTD, Monthly, 15d, 30d reports (Redis-cached) |
| `GET` | `/api/doctor/patients` | Doctor | Paginated & searchable list of assigned patients (`search`, `page`, `limit`) |
| `GET` | `/api/doctor/patients/:id/reports` | Doctor | Assigned patient's reports (Redis-cached) |
| `GET` | `/api/doctor/patients/:id/readings` | Doctor | Assigned patient's paginated & filtered readings |

---

## Notes

### Assumptions
- **Calendar-day storage:** Readings represent a calendar day (`YYYY-MM-DD`) rather than a timestamp, so dates are stored as PostgreSQL `DATE` (`@db.Date`) normalized to UTC midnight to prevent timezone shifts.
- **Future-date check:** Validated against the server's local calendar date (`en-CA` `YYYY-MM-DD`).
- **Auth storage:** The frontend stores the JWT in `localStorage` for straightforward local development.
- **Redis graceful fallback:** If `REDIS_URL` is unset or Redis is unreachable, report endpoints fall back to PostgreSQL cleanly without failing requests.

### What I Would Improve With More Time
- Move JWTs to `httpOnly`, `SameSite=Lax` cookies with refresh token rotation and CSRF protection.
- Add an Admin portal to assign/reassign patients to doctors interactively via UI.
- Replace `console.log` in the BullMQ reminder worker with an email/SMS provider and batch/fan-out queues per user timezone.
- Add end-to-end Playwright tests covering full browser flows.
