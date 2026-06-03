# Payment Gateway Setup Guide (Paystack & Flutterwave)

This guide will help you configure Paystack and Flutterwave payment gateways for the Laravel backend.

## Prerequisites

1. **Paystack Account**: Sign up at [https://dashboard.paystack.com](https://dashboard.paystack.com)
2. **Flutterwave Account**: Sign up at [https://dashboard.flutterwave.com](https://dashboard.flutterwave.com)

## Step 1: Get API Keys

### Paystack Keys

1. Log in to [Paystack Dashboard](https://dashboard.paystack.com)
2. Go to **Settings > API Keys & Webhooks**
3. Copy your **Secret Key** (starts with `sk_test_` for test mode or `sk_live_` for live mode)
4. Copy your **Public Key** (starts with `pk_test_` for test mode or `pk_live_` for live mode)

### Flutterwave Keys

1. Log in to [Flutterwave Dashboard](https://dashboard.flutterwave.com)
2. Go to **Settings > API**
3. Copy your **Secret Key** (starts with `FLWSECK_TEST-` for test mode or `FLWSECK-` for live mode)
4. Copy your **Public Key** (starts with `FLWPUBK_TEST-` for test mode or `FLWPUBK-` for live mode)

## Step 2: Configure Environment Variables

Add the following to your `.env` file:

```env
# Paystack
PAYSTACK_SECRET_KEY=sk_test_your_secret_key_here
PAYSTACK_PUBLIC_KEY=pk_test_your_public_key_here

# Flutterwave
FLUTTERWAVE_SECRET_KEY=FLWSECK_TEST-your_secret_key_here
FLUTTERWAVE_PUBLIC_KEY=FLWPUBK_TEST-your_public_key_here
```

**Important**: 
- Use test keys during development
- Switch to live keys only in production
- Never commit your `.env` file to version control

## Step 3: Configure Webhooks

### Paystack Webhook

1. Go to [Paystack Dashboard > Settings > API Keys & Webhooks](https://dashboard.paystack.com/#/settings/developer)
2. Click **Add Webhook URL**
3. Enter your webhook URL:
   ```
   https://yourdomain.com/api/v1/payments/webhook/paystack
   ```
   For local development with ngrok:
   ```
   https://your-ngrok-url.ngrok.io/api/v1/payments/webhook/paystack
   ```
4. Select events: **charge.success**
5. Click **Add Webhook**

### Flutterwave Webhook

1. Go to [Flutterwave Dashboard > Settings > Webhooks](https://dashboard.flutterwave.com/settings/webhooks)
2. Click **Add Webhook**
3. Enter your webhook URL:
   ```
   https://yourdomain.com/api/v1/payments/webhook/flutterwave
   ```
   For local development with ngrok:
   ```
   https://your-ngrok-url.ngrok.io/api/v1/payments/webhook/flutterwave
   ```
4. Select events: **charge.completed**
5. Set **SECRET HASH** (optional but recommended for security)
6. Click **Save**

## Step 4: Test the Integration

### Test Paystack Payment

1. Use Paystack test card: `4084084084084081`
2. CVV: Any 3 digits (e.g., `408`)
3. Expiry: Any future date (e.g., `12/25`)
4. PIN: Any 4 digits (e.g., `0000`)
5. OTP: Use `123456`

### Test Flutterwave Payment

1. Use Flutterwave test card: `5531886652142950`
2. CVV: `564`
3. Expiry: Any future date (e.g., `09/32`)
4. PIN: `3310`
5. OTP: `123456`

## Step 5: API Endpoints

### Initialize Payment
```
POST /api/v1/payments/initialize
```

**Request Body:**
```json
{
  "amount": 5000.00,
  "email": "user@example.com",
  "eventId": "event-uuid",
  "ticketSelections": [...],
  "currency": "NGN",
  "provider": "paystack"
}
```

**Response:**
```json
{
  "success": true,
  "message": "Payment initialized successfully",
  "data": {
    "authorization_url": "https://checkout.paystack.com/...",
    "reference": "PSK-1234567890",
    "access_code": "abc123",
    "provider": "paystack"
  }
}
```

### Verify Payment
```
GET /api/v1/payments/verify/{reference}?provider=paystack
```

**Response:**
```json
{
  "success": true,
  "message": "Payment verified successfully",
  "data": {
    "status": "success",
    "amount": 5000.00,
    "currency": "NGN",
    "reference": "PSK-1234567890",
    "transactionId": "1234567890",
    "customer": {
      "email": "user@example.com",
      "name": "John Doe"
    },
    "provider": "paystack"
  }
}
```

### Get Transaction Status
```
GET /api/v1/payments/transaction/{reference}
```

## Step 6: Mobile App Integration

The mobile app is already configured to use these endpoints. Ensure:

1. **API Base URL** is set correctly in `app_constants.dart`
2. **Payment Service** uses the correct endpoints (already configured)
3. **WebView** handles payment redirects properly

## Troubleshooting

### Payment Initialization Fails

1. **Check API Keys**: Ensure keys are correctly set in `.env`
2. **Check Network**: Ensure server can reach Paystack/Flutterwave APIs
3. **Check Logs**: Review Laravel logs for detailed error messages
4. **Verify Currency**: Ensure currency is supported (NGN, USD, etc.)

### Webhook Not Receiving Events

1. **Check Webhook URL**: Ensure URL is publicly accessible
2. **Use ngrok for Local Testing**: 
   ```bash
   ngrok http 8000
   ```
3. **Check Webhook Logs**: Review Paystack/Flutterwave dashboard for webhook delivery status
4. **Verify Route**: Ensure webhook routes are not behind authentication

### Payment Verification Fails

1. **Check Reference**: Ensure transaction reference is correct
2. **Check Provider**: Ensure correct provider is specified
3. **Check API Keys**: Ensure keys match the environment (test vs live)

## Security Best Practices

1. **Never expose secret keys** in frontend code
2. **Use HTTPS** in production
3. **Verify webhook signatures** (TODO: implement signature verification)
4. **Use environment variables** for all sensitive data
5. **Enable webhook signature verification** in production

## Production Checklist

- [ ] Switch to live API keys
- [ ] Update webhook URLs to production domain
- [ ] Enable webhook signature verification
- [ ] Test payment flow end-to-end
- [ ] Monitor webhook delivery in dashboard
- [ ] Set up error alerts for failed payments
- [ ] Review and test refund process

## Support

- **Paystack Support**: [https://paystack.com/docs](https://paystack.com/docs)
- **Flutterwave Support**: [https://developer.flutterwave.com/docs](https://developer.flutterwave.com/docs)
