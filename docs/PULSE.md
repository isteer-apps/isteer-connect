# iSteer Pulse – daily Activity, Progress & Outcome (APO) record

Pulse replaces the APO Google Form. Employees record what they did each day; admins see calendars, trends,
challenges and a weekly email report. It shares the backend, database and accounts with iSteer Connect,
so it can later become a tab inside Connect with no data migration.

| Part | Where (pilot) | Code |
|---|---|---|
| Employee app (PWA) | https://isteer-pulse.onrender.com | `pulse/user` |
| Admin app (PWA) | https://isteer-pulse-admin.onrender.com | `pulse/admin` |
| API | https://isteer-api.onrender.com/api/pulse/** | `backend/src/main/java/com/isteer/connect/pulse` |
| Database tables | `pulse_*`, `job_log` (migration `V2__pulse.sql`) | |

## Rules (all enforced on the server)

- **Sign-in:** @isteer.com email → 6-digit code (10 min, 5 tries). First-timers only add their name. Same accounts as Connect.
- **Admin app:** only accounts with `pulse_admin = true` (people in `BOOTSTRAP_ADMIN_EMAILS` get it automatically; admins can add others in Settings).
- **One update per day**, for *today* only (company time zone, `APP_TIMEZONE`, default Asia/Kolkata).
- **Editing:** allowed for 1 hour after first submitting, and never after midnight.
- **Midnight:** at 00:00 the day closes. There is no way to submit or edit a past day.
- **Leave:** an employee can mark today or up to 90 days ahead as leave; a leave day is never "missed". Submitting on a leave day replaces the leave mark.
- **Holidays:** admins add them in Settings; never "missed".
- **Calendar colours:** green = submitted, red = missed weekday, purple = update sent on a weekend or holiday,
  striped grey = leave, amber = holiday, dashed blue = due today. Saturdays and Sundays are never red.
- **Rate:** submitted ÷ expected, where expected = weekdays since the person's start date that are not holidays or leave.
  Today only counts once it is submitted.
- **Feedback:** admins comment on any day; the employee gets an in-app notification and a push notification and can reply.
  "Contact admin" is a general thread per employee. Admin replies and new messages show in the admin Inbox.
- **Notifications:** unread ones stay until seen; seen ones disappear 24 hours later.

## Background jobs

| Job | When | Notes |
|---|---|---|
| Evening reminder | Workdays at the reminder hour (default 18:00) | Push to people who haven't submitted. Once per day. |
| Weekly report | Report day/hour (default Monday 09:00) | HTML email + CSV attachment to the recipients in Settings, covering the 7 days before. Sent late if the server was asleep. Once per week. |
| Cleanup | Every run | Deletes notifications read more than 24 hours ago. |

The free Render server sleeps after 15 minutes without traffic, so jobs are "catch-up" style (`PulseJobs`):
they run every 5 minutes while the server is awake and use `job_log` so each runs once.
`.github/workflows/wake-jobs.yml` wakes the server at 09:02 and 18:02 India time.
On a paid, always-on server the workflow is not needed.

Manual trigger (optional): `POST /api/internal/tick` with header `X-Job-Token: <HMAC-SHA256(JWT_SECRET, "isteer-internal-jobs") as hex>`.

## Configuration

Backend (in addition to the Connect settings): `PULSE_USER_URL`, `PULSE_ADMIN_URL` (used in emails and push links) and
both addresses in `CORS_ALLOWED_ORIGINS`.
Web apps: `VITE_API_ORIGIN` (empty when the API is on the same domain). See `pulse/.env.example`.

## Local development

```bash
# API (see README for database and .env)
cd backend && mvn spring-boot:run                 # http://localhost:8080, set OTP_LOG_TO_CONSOLE=true

cd pulse && npm install
npm run dev:user                                  # http://localhost:5174
npm run dev:admin                                 # http://localhost:5175
```

Tests (against a throwaway database):

```bash
python3 scripts/pulse_api_test.py --db postgresql://isteer:isteer@localhost:5432/pulse_test --jwt-secret "$JWT_SECRET"   # 65 checks
python3 scripts/pulse_seed_demo.py --db postgresql://isteer:isteer@localhost:5432/pulse_test                            # sample data
python3 scripts/pulse_ui_walkthrough.py                                                                                  # browser walkthrough + screenshots
```

## Moving into iSteer Connect later

Everything already lives in the Connect backend and database. To make Pulse a tab in Connect:
1. Reuse `pulse/shared` components (`MonthCalendar`, `ApoView`, `Thread`) in `frontend/` and add a "Daily update" tab calling `/api/pulse/*`.
2. Keep the admin app separate or mount its pages under `/admin/pulse` in Connect.
3. Point `PULSE_USER_URL` at the Connect address so emails and push links open the right place.

No API or database change is needed.
