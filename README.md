# DayLedger — Attendance & Manual-Payout Payroll Tracker

A full-stack application for tracking daily work attendance, leaves, holidays, Saturday overtime bonuses, and manual salary settlements.

## Tech Stack

- **Frontend:** React 19 (TypeScript), Tailwind CSS v4, shadcn/ui (Radix UI primitives), Lucide icons, Sonner toasts
- **Backend:** Node.js, Express (TypeScript), REST API
- **Database & ORM:** SQLite with Prisma ORM
- **Validation & Auth:** Zod validation schemas, JWT stored in `HttpOnly` cookies, bcrypt password hashing

## Core Payroll Rules

1. **Weekday Daily Rate** (default `23,000`): Paid for logging Worked on Monday–Friday.
2. **Half-Day Leave Rate** (default `11,500`): Paid for logging Half-Day Leave on Monday–Friday.
3. **Saturday OT Base Rate** (default `25,000`): Paid for logging Worked on Saturday.
4. **Saturday Attendance Bonus** (default `3,000`): Added to Saturday OT when the Monday–Friday calendar week has zero `FULL_LEAVE` and zero `HALF_DAY` logs. `HOLIDAY` logs preserve bonus eligibility. If a weekday leave is added or removed later while Saturday is unsettled, the Saturday bonus recalculates automatically.
5. **Rate Snapshotting & Settlement Immutability:** Every attendance log snapshots active rates at entry time. Settling a payout links unsettled logs to a `PayoutRecord` and locks them permanently against edits or deletion.

## Setup & Running Locally

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env`:

```bash
cp .env.example .env
```

Ensure `DATABASE_URL="file:./dev.db"` is set in `.env` (and optionally set `JWT_SECRET` to a random 32+ character string for persistent sessions across server restarts).

### 3. Generate Prisma Client & Push SQLite Schema

```bash
npx prisma generate
npx prisma db push
```

### 4. Run the Development Server (Frontend + Backend on Port 3000)

```bash
npm run dev
```

Open `http://localhost:3000` in your browser.

### 5. Production Build & Start

```bash
npm run build
NODE_ENV=production npm start
```
