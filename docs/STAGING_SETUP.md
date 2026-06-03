# Staging Environment Setup

Follow this guide to stand up a **full staging stack** before production. Staging must use **separate** database, payment test keys, and domains from production.

## 1. Provision staging domains

Point DNS A records to your staging server:

| Subdomain | Purpose |
|-----------|---------|
| `staging-api.passproafrica.com.ng` | Laravel API |
| `staging-admin.passproafrica.com.ng` | Next.js admin |
| `staging.passproafrica.com.ng` | Vite landing + web dashboard |

Enable HTTPS (Let's Encrypt via aaPanel or certbot).

## 2. Deploy Laravel API

```bash
git clone <passpro-repo-url> passpro
cd passpro/packages/backend-laravel

composer install --no-dev --optimize-autoloader
cp env.staging.template .env
php artisan key:generate
# Edit .env — fill DB credentials and all third-party keys

php artisan migrate --force
php artisan config:cache
php artisan route:cache
chmod -R 775 storage bootstrap/cache
```

Configure aaPanel site root to `packages/backend-laravel/public`.

### Queue worker (required)

Supervisor program example:

```ini
[program:passpro-staging-worker]
command=php /path/to/passpro/packages/backend-laravel/artisan queue:work --sleep=3 --tries=3
autostart=true
autorestart=true
user=www
```

### Cron (required)

```cron
* * * * * cd /path/to/passpro/packages/backend-laravel && php artisan schedule:run >> /dev/null 2>&1
```

## 3. Deploy admin frontend

```bash
cd passpro/packages/admin-frontend
cp .env.example .env.local
# Set NEXT_PUBLIC_API_URL=https://staging-api.passproafrica.com.ng/api/v1

npm ci
npm run build
npm run start
# Or export static build to your host of choice
```

## 4. Deploy landing page

```bash
cd passpro/packages/landing-page
cp .env.example .env
# Set VITE_API_URL=https://staging-api.passproafrica.com.ng/api/v1

npm ci
npm run build
# Serve dist/ via nginx/aaPanel static site
```

## 5. Configure payment webhooks (test mode)

In **Paystack test dashboard** → Settings → Webhooks:
```
https://staging-api.passproafrica.com.ng/api/v1/payments/webhook/paystack
```

In **Flutterwave test dashboard** → Webhooks:
```
https://staging-api.passproafrica.com.ng/api/v1/payments/webhook/flutterwave
```

## 6. Verify deployment

From your machine:

```powershell
.\scripts\verify-p0-deployment.ps1 -ApiBaseUrl "https://staging-api.passproafrica.com.ng"
```

Or on Linux/macOS:

```bash
./scripts/verify-p0-deployment.sh https://staging-api.passproafrica.com.ng
```

All checks should pass before promoting to production.

## 7. Mobile / verifier against staging

Debug builds only (do not ship staging URLs in release APK):

```bash
cd packages/mobile-app
flutter run --dart-define=USE_PHYSICAL_DEVICE=true --dart-define=PHYSICAL_DEVICE_IP=<staging-server-ip>
```

Or temporarily point debug constants at staging API for QA.

## 8. Go/no-go before production

Complete the critical path on staging:

1. Register + verify OTP
2. Login
3. Browse events
4. Book ticket + Paystack test payment
5. Confirm webhook updates transaction (check Laravel logs)
6. Admin: view booking
7. Verifier: scan ticket QR

See [DEPLOY_ENV_MATRIX.md](./DEPLOY_ENV_MATRIX.md) for the full variable list.
