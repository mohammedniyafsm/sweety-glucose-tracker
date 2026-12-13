# Sweety — Blood Glucose Tracker

Sweety is a full-stack web application where a diabetes patient can record up to 4 blood glucose readings per day and view Daily, Month-to-date, and Monthly (previous month) reports.

## Tech Stack

- **Backend:** Node.js, Express 5, TypeScript, Zod, bcrypt, JSON Web Tokens (JWT)
- **Database:** PostgreSQL 16 + Prisma ORM (`@prisma/adapter-pg`)
- **Frontend:** React 19, Vite, TypeScript, Recharts
- **Testing:** Vitest, Supertest (backend integration), React Testing Library (frontend form tests)
- **Infrastructure:** Docker Compose (PostgreSQL)

## Features Implemented

### Required
- **Authentication:** Sign up (`name`, `email`, `password` hashed with `bcrypt`) and log in with JWT authentication. Users can only view, edit, and delete their own readings.
- **Readings CRUD & Validation:** Add, view, edit, and delete readings (`date`, `slot`, `value` in mg/dl) across 4 slots (`Morning (fasting)`, `After breakfast`, `After lunch`, `After dinner`), enforcing:
  - Value is required (`"Please enter a glucose value."`)
  - Value must be a whole number between 40 and 600 (`"Value must be between 40 and 600 mg/dl."`)
  - Only one reading per slot per day (`"You already have an <slot> reading for this date."`)
  - Maximum 4 readings per day (`"You can add only 4 readings per day."`)
  - Date cannot be in the future (`"Date cannot be in the future."`)
- **Reports:** For any selected date, computes Highest, Lowest, Average (rounded to 1 decimal), and Count (with empty states):
  - **Daily:** Selected date + list of readings by slot
  - **Month-to-date:** 1st of the selected month through the selected date
  - **Monthly:** Entire previous calendar month

### Bonus Tasks Included
- **Pagination:** `GET /api/readings?page=1&limit=20` (UI paginates at 10 readings per page)
- **Charts:** Interactive Recharts line chart for previous-month readings with a 70–140 mg/dl target band
- **Docker:** Full-stack `docker-compose.yml` (`db`, `redis`, `server`, `client`)
- **Frontend Tests:** React Testing Library tests for `ReadingForm`
- **Redis Caching:** `GET /api/reports` cached in Redis (`X-Cache: HIT/MISS`) and invalidated on reading mutations
- **BullMQ Background Job:** Daily reminder queue & worker (`pnpm worker`) logging reminders for patients with `< 4` readings today
- **Doctor Role:** Doctor account (`doctor@sweety.app`) with Doctor Portal UI to view reports of assigned patients

## Getting Started

### 1. Prerequisites
- Node.js 22+
- `pnpm` (`npm install -g pnpm`)
- Docker (for PostgreSQL) or a local PostgreSQL 16 instance

### 2. Environment Variables
Copy `.env.example` to `server/.env`:
```bash
cp .env.example server/.env
```
Update `DATABASE_URL` and `JWT_SECRET` in `server/.env` if needed.

### 3. Start PostgreSQL & Redis (or Full Stack via Docker)
For local development (database + Redis in Docker, app running locally):
```bash
docker compose up -d db redis
```

Or run the entire stack (PostgreSQL, Redis, API server, and React client on `http://localhost:8080`) in Docker:
```bash
docker compose up --build
```

### 4. Install Dependencies & Set Up Database
```bash
cd server
pnpm install
pnpm prisma:generate
pnpm prisma:migrate
pnpm seed
```
The seed script creates two demo accounts:
- **Patient:** `demo@sweety.app` / `Password123!` (assigned to the demo doctor, with 13 readings)
- **Doctor:** `doctor@sweety.app` / `Password123!` (can view `Demo Patient` reports in the Doctor Portal)

In a second terminal, install frontend dependencies:
```bash
cd client
pnpm install
```

### 5. Run the App
Start the backend (`http://localhost:3000`):
```bash
cd server
pnpm dev
```

Optionally start the BullMQ daily reminder worker:
```bash
cd server
pnpm worker
```

Start the frontend (`http://localhost:5173`, proxies `/api` to port `3000`):
```bash
cd client
pnpm dev
```

### 6. Run Tests & Checks
Backend integration tests & typecheck:
```bash
cd server
npx tsc --noEmit
pnpm test
```

Frontend unit/component tests, lint & build:
```bash
cd client
pnpm test
pnpm lint
pnpm build
```

## API Endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| `POST` | `/api/auth/register` | Register a new user |
| `POST` | `/api/auth/login` | Log in and receive JWT |
| `GET` | `/api/auth/me` | Get current authenticated user |
| `GET` | `/api/readings?page=1&limit=20` | List user's readings (paginated) |
| `POST` | `/api/readings` | Create a reading (enforces all 5 rules) |
| `PUT` | `/api/readings/:id` | Update a user-owned reading |
| `DELETE` | `/api/readings/:id` | Delete a user-owned reading |
| `GET` | `/api/reports?date=YYYY-MM-DD` | Daily, Month-to-date, and Monthly reports (Redis-cached) |
| `GET` | `/api/doctor/patients` | List patients assigned to the authenticated doctor |
| `GET` | `/api/doctor/patients/:id/reports?date=YYYY-MM-DD` | View an assigned patient's reports |

## Notes

### Assumptions
- **Date-only storage:** Readings represent a calendar day (`YYYY-MM-DD`) rather than an exact timestamp, so dates are stored as PostgreSQL `DATE` (`@db.Date`) normalized to UTC midnight to avoid timezone off-by-one shifts.
- **Future-date check:** Compared against the server's local calendar date (`en-CA` `YYYY-MM-DD`).
- **Auth storage:** The frontend stores the JWT in `localStorage` for simplicity in local development.

### What I Would Improve With More Time
- Move JWT to `httpOnly`, `SameSite=Lax` cookies with CSRF protection and refresh tokens.
- Add Redis caching for `/api/reports` invalidated on reading mutations.
- Add end-to-end Playwright tests covering the full login -> add reading -> report update flow.
- Add a Dockerfile for `server/` and `client/` in `docker-compose.yml` for one-command full-stack deployment.
