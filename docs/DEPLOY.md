# Deploying iSteer Connect

Where each part runs:

| Part | Service | Cost |
|---|---|---|
| PWA (frontend) | **Vercel** | Free |
| API (backend, Docker) | **Render** (Starter) | ~$7/month. Free works for testing, but it sleeps after 15 min idle, so scheduled posts and pushes wait until someone opens the app |
| Database | **Neon** PostgreSQL | Free tier |
| Photos & videos | **Cloudflare R2** | Free up to 10 GB |
| OTP emails | **Brevo** SMTP | Free, 300 emails/day |

Do the steps in order. Keep a notes file open to paste values into.

---

## 1. Generate your secrets (once)

```bash
node scripts/generate-keys.mjs
```
Save the three lines (`JWT_SECRET`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`). Keep the VAPID keys forever: changing them means everyone has to turn notifications on again.

## 2. Put the code on GitHub

Create a **private** repository and push the `isteer-app` folder. `.gitignore` already keeps `.env` files out.

## 3. Database: Neon

1. Sign up at neon.tech → **Create project** → region **Singapore (ap-southeast-1)**.
2. Open **Connection details**, choose **Java**. You'll see something like
   `jdbc:postgresql://ep-xxx.ap-southeast-1.aws.neon.tech/neondb?sslmode=require&user=...&password=...`
3. Note down:
   - `DATABASE_URL` = the part **before** `&user=` (keep `?sslmode=require`)
   - `DATABASE_USERNAME`, `DATABASE_PASSWORD` = the user and password

Tables are created automatically on the first start.

## 4. File storage: Cloudflare R2

1. Cloudflare dashboard → **R2** → **Create bucket** → name `isteer-media`.
2. Bucket → **Settings** → **Public access** → enable the **r2.dev subdomain**. Copy the public URL (`https://pub-xxxx.r2.dev`). That's `STORAGE_PUBLIC_BASE_URL`.
   (Later you can connect a custom domain like `media.isteer.com` instead.)
3. R2 overview → **Manage R2 API Tokens** → **Create API token** → permission **Object Read & Write**, bucket `isteer-media`.
   Copy **Access Key ID** → `S3_ACCESS_KEY`, **Secret Access Key** → `S3_SECRET_KEY`, and the **S3 endpoint** `https://<account-id>.r2.cloudflarestorage.com` → `S3_ENDPOINT`.

## 5. Email: Brevo

1. Sign up at brevo.com → **Settings → Senders, domains** → add and verify the sender address you'll send from.
2. **SMTP & API → SMTP** → **Generate a new SMTP key**.
   `SMTP_HOST=smtp-relay.brevo.com`, `SMTP_PORT=587`, `SMTP_USERNAME` = the login shown there, `SMTP_PASSWORD` = the key.
3. `MAIL_FROM=iSteer <the-address-you-verified>`

> Corporate mailboxes often filter mail from unknown senders. For reliable delivery to `@isteer.com`, ask IT to add Brevo's SPF/DKIM records for isteer.com, or to give you an Office 365 SMTP account (see MIGRATION.md). Until then, check the spam/quarantine folder.

## 6. Backend: Render

1. render.com → **New → Blueprint** → choose your repo. Render reads `render.yaml` and creates **isteer-api**.
2. Fill the empty variables:

| Variable | Value |
|---|---|
| DATABASE_URL / USERNAME / PASSWORD | from step 3 |
| JWT_SECRET, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY | from step 1 |
| BOOTSTRAP_ADMIN_EMAILS | your work email (you become admin when you sign up) |
| SMTP_USERNAME, SMTP_PASSWORD, MAIL_FROM | from step 5 |
| STORAGE_PUBLIC_BASE_URL, S3_BUCKET (`isteer-media`), S3_ENDPOINT, S3_ACCESS_KEY, S3_SECRET_KEY | from step 4 |
| CORS_ALLOWED_ORIGINS, PUBLIC_APP_URL | leave for now; set after step 7 |

3. Deploy. The first build takes ~5 minutes. When it's live, open `https://isteer-api.onrender.com/actuator/health`. It should say `{"status":"UP"}`.
   Copy your API URL (e.g. `https://isteer-api.onrender.com`).

## 7. Frontend: Vercel

1. vercel.com → **Add New → Project** → import the repo → **Root Directory: `frontend`** (framework: Vite is detected).
2. **Environment Variables**:
   - `VITE_API_ORIGIN` = `https://isteer-api.onrender.com`
   - `VITE_WS_URL` = `wss://isteer-api.onrender.com/ws`
3. Deploy and copy the URL (e.g. `https://isteer-connect.vercel.app`).
4. Back in Render, set `CORS_ALLOWED_ORIGINS` and `PUBLIC_APP_URL` to that exact URL (no trailing slash) and redeploy.

## 8. First run

1. Open the Vercel URL → **Create your account** with the email you put in `BOOTSTRAP_ADMIN_EMAILS`.
2. You'll see **Admin panel** in the sidebar (laptop) or at `/admin` (phone). Set people's **joining dates** and **founder** flags under **Employees & tenure**.
3. Share the link. Colleagues sign up with their `@isteer.com` email.

### Installing on phones
- **Android (Chrome):** open the link → menu ⋮ → **Install app** (or the install prompt). Notifications work right away after allowing them.
- **iPhone (Safari, iOS 16.4+):** **Share → Add to Home Screen**, then open iSteer from the Home Screen and tap **Turn on notifications**. Push doesn't work in a normal Safari tab, which is an Apple rule.

## Troubleshooting

| Symptom | Fix |
|---|---|
| "Invalid CORS request" | `CORS_ALLOWED_ORIGINS` on Render must exactly match the Vercel URL |
| No OTP email | Check Render logs for "Failed to send email"; verify the Brevo sender; check spam |
| Photos break after a redeploy | You're on `STORAGE_TYPE=local`. Render disks are wiped; use R2 (`STORAGE_TYPE=s3`) |
| Chat doesn't update live | `VITE_WS_URL` must start with `wss://` and end with `/ws`; redeploy Vercel after changing it |
| No notifications on iPhone | The app must be opened from the Home Screen icon, iOS 16.4+, and notifications allowed |
| First load slow in the morning | Render free plan was asleep; use Starter or another always-on host |
