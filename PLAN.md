# ChapterConnect — Build Plan

A companion to GivePulse for WSU sorority/fraternity chapters: officers upload the GivePulse
service-hours export, members see how close they are to the semester requirement.

**Stack:** Next.js 15 (App Router, TypeScript) · Supabase (Postgres + Auth) · GitHub · Vercel
**Footer on every page:** "Made for MIS325"

## Decisions (locked)

| Topic | Decision |
|---|---|
| Login | Email + password via Supabase Auth. Email confirmation turned **off** in Supabase. |
| Roles | `member` by default. Signing up with the correct **officer access code** makes you an `officer`. The code lives in a private Supabase table (`app_secrets`), checked by a database trigger, so it never ships to the browser and needs no extra secret key in Vercel. |
| Chapters | One chapter per deployment. |
| Matching | Service records store the member's email (lower-case). A member sees every record whose email matches their login email, including rows uploaded before they signed up. |
| Status | % of required hours done: **On Track** ≥ 75% · **Approaching** 50–74% · **Behind** < 50%. If there's no requirement yet, everyone is On Track. |
| "Met requirement" | completed ≥ required (and required > 0). |
| No double-counting | Each row gets a fingerprint (`row_hash`) = email + date + opportunity + hours (+ a counter for identical rows within one file, or the file's own ID column if it has one). The database has `unique(semester_id, row_hash)`, and uploads use "insert, ignore duplicates". Re-uploading the same file adds 0 rows; uploading a newer export adds only the new rows. |
| Declined rows | Rows whose Status says Declined/Rejected are skipped. Everything else counts. |
| File format | `.xlsx`. Header row is found automatically (first 15 rows); column names are matched loosely (e.g. "Email", "Email Address"; "Hours", "Total Hours"; "Opportunity", "Event"; "Start Date", "Date"). |

## Data model (`supabase/schema.sql`)

- `profiles` — id (= auth user), email, full_name, role
- `semesters` — name ("Fall 2026"), required_hours
- `service_records` — semester_id, email, member_name, opportunity, service_date, hours, row_hash, upload_id
- `uploads` — log of each upload (file, rows read / added / skipped)
- `app_secrets` — officer access code (no read access for anyone)
- Row Level Security: members read only their own records; officers read/write everything.

## Pages

| Route | Who | What |
|---|---|---|
| `/` | anyone | Landing → sends logged-in users to their dashboard |
| `/login`, `/signup` | anyone | Email/password; signup has optional officer code |
| `/dashboard` | member (and officers) | Semester picker, completed / required / remaining, progress bar, my records |
| `/officer` | officer | Chapter totals (total hours, average per member, % met), member table with status, set required hours, weekly-hours chart (nice-to-have) |
| `/officer/upload` | officer | Pick semester + upload Excel → summary (added, duplicates, invalid rows, unmatched emails) |

## Build loops & checkpoints (you do the 🟢 steps)

> Status (Dec 14): code for Loops 1–4 is written but **not yet built or run**, because Node.js isn't
> installed on this PC yet. Each loop below is now a test-and-commit checkpoint.

**Loop 0 — Tools.** 🟢 Install Node.js LTS (nodejs.org) and Git (git-scm.com), then reopen the terminal.

**Loop 1 — Skeleton + auth + footer.**
- Code: project files, Supabase clients, middleware, login/signup/logout, layout + footer.
- 🟢 **Set up Supabase** (new project → run `supabase/schema.sql` → change the officer code → turn off "Confirm email" → copy URL + anon key into `.env.local`).
- 🟢 `npm install` → `npm run dev` → sign up once with the officer code and once without.
- 🟢 **Commit + push** (create the GitHub repo here).

**Loop 2 — Upload + no double-counting + sample data.**
- Code: Excel parser, upload action, semester creation, `npm run sample` generates the demo files.
- 🟢 Upload `sample-data/givepulse-fall-2026.xlsx` twice → second time says "0 added".
- 🟢 **Commit + push.**

**Loop 3 — Dashboards + required hours.**
- Code: officer dashboard (totals, table, status), required-hours form, member dashboard.
- 🟢 Set required hours to 10, sign up as a sample member (e.g. `avery.johnson@example.com`) and check their dashboard.
- 🟢 **Commit + push**, then **deploy on Vercel** (import the GitHub repo, add the two env vars).

**Loop 4 — Nice-to-have.** Weekly chapter-hours chart on the officer dashboard.

## Known limitations (fine for the class demo)

- No email confirmation means anyone could sign up with someone else's email and see that person's hours. Turning confirmation back on later fixes this with no code change.
- If GivePulse changes a row's hours *after* you uploaded it, the edited row looks new and both copies count. Fix: officer clears the semester's records (button on the officer dashboard) and re-uploads the latest export.
- One chapter per deployment.
