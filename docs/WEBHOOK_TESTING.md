# Payment Webhook Testing

Webhooks are the **revenue-critical path**. A payment can succeed at Paystack/Flutterwave but fail to confirm in PassPro if webhooks are misconfigured.

## Webhook URLs

Replace `{API}` with your environment base URL (no trailing slash):

| Provider | Method | URL |
|----------|--------|-----|
| Paystack | POST | `{API}/api/v1/payments/webhook/paystack` |
| Flutterwave | POST | `{API}/api/v1/payments/webhook/flutterwave` |

Examples:
- Local: `http://localhost:8000/api/v1/payments/webhook/paystack`
- Staging: `https://staging-api.passproafrica.com.ng/api/v1/payments/webhook/paystack`
- Production: `https://api.passproafrica.com.ng/api/v1/payments/webhook/paystack`

## Local testing with ngrok

When testing on localhost, payment providers cannot reach your machine without a tunnel:

```powershell
# Terminal 1 — Laravel API
cd packages/backend-laravel
php artisan serve

# Terminal 2 — ngrok
npx ngrok http 8000
```

Copy the ngrok HTTPS URL and set webhooks to:
```
https://<ngrok-id>.ngrok.io/api/v1/payments/webhook/paystack
```

Update Paystack/Flutterwave test dashboard webhook URL each time ngrok restarts (unless using a paid static domain).

## Automated smoke tests

Run the verification script (checks routes are reachable):

```powershell
.\scripts\verify-p0-deployment.ps1 -ApiBaseUrl "http://localhost:8000"
```

```bash
./scripts/verify-p0-deployment.sh http://localhost:8000
```

## Manual Paystack webhook test

### Step 1 — Confirm route is live

```bash
curl -s -o /dev/null -w "%{http_code}" -X POST \
  http://localhost:8000/api/v1/payments/webhook/paystack \
  -H "Content-Type: application/json" \
  -d '{"event":"charge.success","data":{"reference":"test_ref_missing_txn"}}'
```

Expected: HTTP **200** with JSON `{"success":true,"message":"Webhook processed"}` (even if no matching transaction exists).

If you get **404**: routes not deployed or wrong URL prefix.  
If you get **419** or **500**: check Laravel logs in `storage/logs/laravel.log`.

### Step 2 — Full payment flow (staging)

1. Create a test event with tickets on staging
2. Initialize payment via app or API:
   ```
   POST /api/v1/payments/initialize
   ```
3. Complete payment with Paystack test card (`4084084084084081`, CVV `408`, expiry any future date, OTP `123456`)
4. Watch Laravel logs:
   ```bash
   tail -f packages/backend-laravel/storage/logs/laravel.log
   ```
5. Look for:
   - `Webhook received`
   - `Charge success event`
   - `Verification result`
   - `Transaction status updated to success`

### Step 3 — Verify in database

```sql
SELECT reference, status, metadata FROM transactions ORDER BY created_at DESC LIMIT 5;
```

Status should be `success` and metadata should include `webhookReceived: true`.

## Manual Flutterwave webhook test

Same flow using Flutterwave test cards and webhook URL:
```
{API}/api/v1/payments/webhook/flutterwave
```

Send a test POST:

```bash
curl -X POST http://localhost:8000/api/v1/payments/webhook/flutterwave \
  -H "Content-Type: application/json" \
  -d '{"event":"charge.completed","data":{"tx_ref":"test_ref","status":"successful","id":"12345"}}'
```

Expected: HTTP **200**, `Webhook processed`.

## Paystack dashboard test

Paystack → Settings → Webhooks → **Send test webhook**

Confirm your server logs show the event and returns 200. Paystack retries on non-2xx responses.

## Common failures

| Symptom | Likely cause | Fix |
|---------|--------------|-----|
| Webhook never arrives | Wrong URL in dashboard | Update URL; use ngrok for local |
| 404 on webhook | API not deployed / wrong path | Confirm `/api/v1/payments/webhook/paystack` |
| Payment succeeds, status stays pending | Webhook URL points to old Node server | Update to Laravel URL |
| 500 on webhook | DB down or missing `APP_KEY` | Check logs, run migrations |
| CORS error in browser | N/A for webhooks | Webhooks are server-to-server |
| Transaction not found | Initialize payment never created DB row | Test full initialize → pay flow |

## Security note

Webhook handlers currently log events but **signature verification is marked TODO** in `PaymentController`. Before production hardening (P1), implement:

- Paystack: `x-paystack-signature` HMAC validation
- Flutterwave: `verif-hash` header check

## Sign-off checklist

Before production go-live:

- [ ] Paystack live webhook URL points to production API
- [ ] Flutterwave live webhook URL points to production API
- [ ] Test payment on staging completes end-to-end
- [ ] Laravel logs show webhook + verification + DB update
- [ ] `verify-p0-deployment` script passes on staging API
- [ ] No webhook URLs still pointing to localhost or old Node port (5000/3000)
