# iSteer Connect

The internal social app for iSteer: communities, posts, chat, stories, achievements and tenure stones, installable on Android, iPhone and desktop as a PWA.

**Stack:** Java 21 · Spring Boot 3.5 · PostgreSQL · WebSocket (STOMP) · Web Push (VAPID) · S3-compatible storage · React 19 · Vite · Workbox

```
isteer-app/
├── backend/            Spring Boot API (REST + WebSocket + scheduled jobs)
├── frontend/           React PWA (phone + laptop layouts, service worker)
├── docs/               DEPLOY.md · MIGRATION.md · API.md
├── scripts/            key generator, demo seeder, end-to-end API test
├── docker-compose.yml  whole stack on one machine
└── render.yaml         one-click backend on Render
```

## iSteer Pulse (daily APO record)

The repo also contains **iSteer Pulse** (`pulse/`): an employee app and an admin app for the daily
Activity, Progress & Outcome record, served by the same API. See [docs/PULSE.md](docs/PULSE.md).

## Features

**Sign-up and login**
- Only `@isteer.com` emails (checked on the server), 6-digit email OTP (10-minute expiry, resend cooldown, attempt limit)
- Username, password, profile photo with crop; login by email or username; forgot password via OTP
- Rotating refresh tokens, rate-limited login and OTP endpoints

**Profiles and tenure stones**
- Bronze (1–4 years), Silver (5), Gold (6+) with the year count, drawn on the profile picture
- Diamond for founding members, shown on the profile only (never next to names)
- Joining date and founder status are set by admins/HR; stones update automatically on anniversaries
- Story ring on the profile picture when someone has an active story

**Communities**
- Cultural, Tennis, Cricket, SOIE and iSteer Alumni created on first run
- Anyone can create a community and add colleagues; it goes live after admin approval
- Only admin-approved members can enter; anyone can see members and community stories
- **Posts tab:** text, notice, poster, circular, event (date, place, Going / Can't make it); photos, video and files; five reactions; pin; report; Reply opens a thread
- **Messages tab:** real-time group chat with photos/videos/files, typing indicator, @mentions; threads from posts appear at the top
- Per-community mute

**iSteer Global**
- Everyone is in it; only admins post. Scheduled announcements (e.g. New Year at 00:00)
- Automatic birthday and work-anniversary wishes every morning

**Stories and Achievements**
- Photo, video or text stories for 24 hours, to your own story or a community's
- Stories tab (people + communities, seen state), full-screen viewer with progress, pause, mute, reply (sent as a direct message), like, viewers list
- Expired stories stay on the profile as Achievements

**Everything else**
- Direct messages (story replies land here), notifications page, people search
- Push notifications on Android, desktop browsers and iPhone (iOS 16.4+, after Add to Home Screen)
- 2-second logo intro on the first open of each day
- Installable, works offline with cached content, no visible scrollbars, phone + laptop layouts
- **Admin panel:** overview, approvals (communities + join requests), employees & tenure (joining date, founder, role, active/alumni/deactivated), scheduled announcements, reports

## Run it locally

Needs Java 21, Maven, Node 20+, PostgreSQL 14+.

```bash
# 1. database
createdb isteer   # or: psql -c "create user isteer with password 'isteer'" -c "create database isteer owner isteer"

# 2. backend
cd backend
cp .env.example .env
node ../scripts/generate-keys.mjs >> .env     # JWT secret + VAPID keys
# in .env set: BOOTSTRAP_ADMIN_EMAILS=you@isteer.com and OTP_LOG_TO_CONSOLE=true
set -a; . ./.env; set +a
mvn spring-boot:run                            # http://localhost:8080

# 3. frontend (new terminal)
cd frontend
npm install
npm run dev                                    # http://localhost:5173
```

With `OTP_LOG_TO_CONSOLE=true` and no SMTP configured, sign-up codes appear in the backend log.

Optional:
```bash
python3 scripts/seed_demo.py http://localhost:8080 /path/to/backend.log      # demo people, posts, stories
python3 scripts/api_smoke_test.py http://localhost:8080 /path/to/backend.log # 59 end-to-end checks
```

Or everything in Docker: `docker compose up -d --build` → app on http://localhost:8088, test inbox on http://localhost:8025.

## Deploy

See **[docs/DEPLOY.md](docs/DEPLOY.md)** (Vercel + Render + Neon + Cloudflare R2 + Brevo, all with free or cheap tiers).
Handing it to iSteer IT: **[docs/MIGRATION.md](docs/MIGRATION.md)**.
