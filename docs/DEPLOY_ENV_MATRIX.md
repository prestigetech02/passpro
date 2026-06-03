# PassPro Deployment Environment Matrix

Use this matrix before every staging or production deploy. **Every row must be set for the target environment.**

## Domain map (recommended)

| Service | Local | Staging | Production |
|---------|-------|---------|------------|
| API | `http://localhost:8000` | `https://staging-api.passproafrica.com.ng` | `https://api.passproafrica.com.ng` |
| Admin | `http://localhost:3000` | `https://staging-admin.passproafrica.com.ng` | `https://admin.passproafrica.com.ng` |
| Landing / web dashboard | `http://localhost:5173` | `https://staging.passproafrica.com.ng` | `https://passproafrica.com.ng` |
| Mobile (release) | emulator / device IP | staging API via debug build | `https://api.passproafrica.com.ng` (baked in) |
| Verifier (release) | emulator | staging API via debug | `https://api.passproafrica.com.ng` |

---

## Laravel API (`packages/backend-laravel/.env`)

| Variable | Required | Local example | Staging / Prod notes |
|----------|----------|---------------|----------------------|
| `APP_ENV` | Yes | `local` | `staging` or `production` |
| `APP_DEBUG` | Yes | `true` | **`false`** in staging/prod |
| `APP_KEY` | Yes | `php artisan key:generate` | Unique per environment |
| `APP_URL` | Yes | `http://localhost:8000` | Must match public API URL |
| `DB_*` | Yes | local MySQL | **Separate DB per env** |
| `PAYSTACK_SECRET_KEY` | Yes | `sk_test_...` | Test on staging; live on prod only |
| `PAYSTACK_PUBLIC_KEY` | Yes | `pk_test_...` | Match secret key mode |
| `FLUTTERWAVE_SECRET_KEY` | Yes | `FLWSECK_TEST-...` | Test on staging |
| `FLUTTERWAVE_PUBLIC_KEY` | Yes | `FLWPUBK_TEST-...` | Test on staging |
| `FCM_SERVICE_ACCOUNT_PATH` | Yes | path to JSON | File must exist on server |
| `CLOUDINARY_*` | Yes | dev cloud | Can share or split by env |
| `CORS_ORIGINS` | Yes | localhost ports | All admin + landing domains |
| `ADMIN_FRONTEND_URL` | Yes | `http://localhost:3000` | Admin URL for redirects/links |
| `MOBILE_APP_URL` | Yes | — | Used in payment callbacks |
| `MAIL_*` | Recommended | — | Required for OTP emails |
| `GOOGLE_CLIENT_ID/SECRET` | If OAuth | — | Separate OAuth clients per env |
| `SMARTSMS_*` | If SMS | — | Test sender on staging |
| `PAYSCRIBE_*` | If airtime/data | test keys | Never mix test/live |
| `QUEUE_CONNECTION` | Yes | `database` | Requires queue worker on server |
| `JWT_SECRET` | Yes | random string | Unique per environment |

**Templates:** `env.template` (local), `env.staging.template` (staging)

---

## Admin frontend (build-time)

| Variable | File | Required | Example |
|----------|------|----------|---------|
| `NEXT_PUBLIC_API_URL` | `.env.local` | Yes | `https://staging-api.passproafrica.com.ng/api/v1` |

Set **before** `npm run build`. See `packages/admin-frontend/.env.example`.

---

## Landing page (build-time)

| Variable | File | Required | Example |
|----------|------|----------|---------|
| `VITE_API_URL` | `.env` | Staging only | `https://staging-api.passproafrica.com.ng/api/v1` |

Production builds auto-use `https://api.passproafrica.com.ng/api/v1` when `import.meta.env.PROD` is true. See `packages/landing-page/.env.example`.

---

## Mobile app

| Setting | Location | Notes |
|---------|----------|-------|
| Production API | `lib/core/constants/app_constants.dart` | `productionBaseUrl` — change only for new prod domain |
| Debug API | same file + `--dart-define` | Port **8000** (Laravel) |
| Firebase | `android/app/google-services.json`, iOS plist | Per Firebase project/environment |

---

## Verifier app

| Setting | Location | Notes |
|---------|----------|-------|
| Production API | `lib/core/constants/app_constants.dart` | Port **8000** in debug |
| Debug | Android `10.0.2.2:8000`, iOS `localhost:8000` | |

---

## Payment webhooks (configure in provider dashboards)

| Provider | URL |
|----------|-----|
| Paystack | `{APP_URL}/api/v1/payments/webhook/paystack` |
| Flutterwave | `{APP_URL}/api/v1/payments/webhook/flutterwave` |

**Staging example:**
```
https://staging-api.passproafrica.com.ng/api/v1/payments/webhook/paystack
https://staging-api.passproafrica.com.ng/api/v1/payments/webhook/flutterwave
```

See [WEBHOOK_TESTING.md](./WEBHOOK_TESTING.md) for verification steps.

---

## Pre-deploy checklist (quick)

- [ ] Correct `.env` / build vars for target environment
- [ ] Database is **not** shared between staging and production
- [ ] Payment keys match environment (test vs live)
- [ ] Webhook URLs updated in Paystack + Flutterwave dashboards
- [ ] `CORS_ORIGINS` includes all frontend domains
- [ ] Queue worker + cron running (API server)
- [ ] Run `scripts/verify-p0-deployment.ps1` or `.sh` against target API URL
