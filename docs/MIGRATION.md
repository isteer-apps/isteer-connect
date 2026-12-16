# Moving iSteer Connect to iSteer's own infrastructure

The app has no hard-coded hosts, keys or domains. Everything is environment variables, standard protocols and Docker images. Moving it is configuration work.

## What the app needs

| Need | Standard used | iSteer options |
|---|---|---|
| Run the API | Docker image (`backend/Dockerfile`), port 8080, health at `/actuator/health` | AWS ECS/App Runner, Azure Container Apps/App Service, GCP Cloud Run, Kubernetes, any VM with Docker |
| Serve the PWA | Static files (`frontend/dist`) or `frontend/Dockerfile` (nginx) | S3+CloudFront, Azure Static Web Apps, nginx on a VM, or the same container host |
| Database | PostgreSQL 14+ (schema via Flyway migrations, applied on start) | AWS RDS/Aurora, Azure Database for PostgreSQL, Cloud SQL, on-prem Postgres |
| Files | S3 API (`STORAGE_TYPE=s3`) | AWS S3 (+CloudFront), Azure Blob via S3 gateway, MinIO on-prem, R2 |
| Email | SMTP | Office 365 (`smtp.office365.com:587`), SES, SendGrid, on-prem relay |
| Push | Web Push with VAPID keys | No vendor; keep the existing key pair |
| Live chat | WebSocket at `/ws` | Load balancer must allow WebSocket upgrades (ALB, App Gateway, nginx all do) |

## Step by step

1. **Database.** Create PostgreSQL, then copy the data:
   ```bash
   pg_dump --no-owner --no-acl "$OLD_DATABASE_URL" > isteer.sql
   psql "$NEW_DATABASE_URL" < isteer.sql
   ```
   (Use the `postgresql://` form of the URLs for pg tools; the app uses `jdbc:postgresql://…`.)

2. **Files.** Copy the bucket. With rclone: `rclone sync r2:isteer-media s3:isteer-media`.
   If the public URL of files changes (e.g. to `https://media.isteer.com`), update stored links once:
   ```sql
   -- replace OLD and NEW with the two base URLs
   UPDATE users          SET avatar_url = replace(avatar_url, 'OLD', 'NEW');
   UPDATE communities    SET icon_url   = replace(icon_url,   'OLD', 'NEW');
   UPDATE stories        SET media_url  = replace(media_url,  'OLD', 'NEW');
   UPDATE post_media     SET url        = replace(url,        'OLD', 'NEW');
   UPDATE message_media  SET url        = replace(url,        'OLD', 'NEW');
   UPDATE dm_media       SET url        = replace(url,        'OLD', 'NEW');
   ```
   Tip: point a company domain (e.g. `media.isteer.com`) at the bucket from day one and this step is never needed.

3. **API.** Build and run `backend/Dockerfile` with the variables from `backend/.env.example`. Keep `JWT_SECRET` (or everyone gets signed out once) and **keep the VAPID keys** (or everyone must re-enable notifications). Point `SMTP_*` at Office 365 or the company relay; set `MAIL_FROM` to a real mailbox like `no-reply@isteer.com`.

4. **PWA.** Either:
   - **One domain (simplest):** run `frontend/Dockerfile` (nginx proxies `/api`, `/files`, `/ws` to the API). Build with empty `VITE_API_ORIGIN` / `VITE_WS_URL`.
   - **Separate domains:** build with `VITE_API_ORIGIN=https://api.connect.isteer.com` and `VITE_WS_URL=wss://api.connect.isteer.com/ws`, and set the API's `CORS_ALLOWED_ORIGINS` to the PWA's domain.

5. **Domain.** e.g. `connect.isteer.com` → PWA. HTTPS is required (service workers and push don't work without it).

6. **Switch over.** Put the old site in read-only for a few minutes (or do it at night), run steps 1–2 again for the latest data, change DNS, and test sign-in, a photo post, chat, a story and a push notification.

> Changing the PWA's domain means a fresh install for users: the app is tied to its origin, so people re-add it to their Home Screen and allow notifications again. Plan the final domain early.

## Scaling

- One API instance comfortably serves a few thousand employees.
- For more than one API instance: switch the WebSocket broker to RabbitMQ (`enableStompBrokerRelay` in `WebSocketConfig`), and keep `STORAGE_TYPE=s3`. Login rate limits are per instance; put them behind the load balancer/WAF if needed.
- Scheduled jobs (publishing scheduled posts, birthday wishes) run in every instance; with several instances, enable them on one only or add ShedLock.

## Security notes for review

- Passwords: BCrypt (cost 11). OTPs: hashed, 10-minute expiry, 5 attempts, resend cooldown, hourly cap.
- Sessions: 20-minute JWT access tokens + rotating refresh tokens (hashed in the DB, revocable).
- Only the configured email domain can register (server-side check).
- Uploads: type and size checks, random file names, no execution.
- Admin endpoints need the ADMIN role; community content needs approved membership (REST and WebSocket).
- Deactivating a user revokes their sessions; marking someone Alumni removes them from all communities except iSteer Alumni.
