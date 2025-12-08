# Paystack Webhook Setup

## Webhook URL

### For Local Development (Testing)
```
http://192.168.0.178:3000/api/v1/payments/webhook/paystack
```
**Note:** Replace `192.168.0.178` with your computer's local IP address if different.

### For Production
```
https://your-domain.com/api/v1/payments/webhook/paystack
```
**Note:** Replace `your-domain.com` with your actual backend domain.

## How to Set Up on Paystack Dashboard

1. **Log in to your Paystack Dashboard**
   - Go to https://dashboard.paystack.com

2. **Navigate to Settings**
   - Click on **Settings** in the sidebar
   - Select **API Keys & Webhooks**

3. **Add Webhook URL**
   - Scroll down to the **Webhooks** section
   - Click **Add Webhook URL**
   - Enter your webhook URL (use production URL for live, local for testing)
   - Select the events you want to listen to:
     - ✅ `charge.success` (Required - for successful payments)
     - ✅ `charge.failed` (Optional - for failed payments)
     - ✅ `transfer.success` (Optional - if you do transfers)
     - ✅ `transfer.failed` (Optional - if you do transfers)

4. **Save the Webhook**
   - Click **Save** or **Add Webhook**
   - Paystack will send a test webhook to verify the URL is working

## Webhook Endpoint Details

**Endpoint:** `POST /api/v1/payments/webhook/paystack`

**What it does:**
- Receives payment notifications from Paystack
- Verifies the transaction
- Updates transaction status in database
- Confirms bookings and generates QR codes
- Sends notifications to users

**Events Handled:**
- `charge.success` - Payment successful
- `charge.failed` - Payment failed (if enabled)

## Testing the Webhook

### Using Paystack Test Mode
1. Use your **Test Secret Key** in `.env`
2. Set webhook URL to your local backend (use ngrok for local testing)
3. Make a test payment
4. Check your backend logs for webhook receipt

### Using ngrok for Local Testing
```bash
# Install ngrok: https://ngrok.com/download
ngrok http 3000

# Use the ngrok URL in Paystack dashboard:
# https://your-ngrok-url.ngrok.io/api/v1/payments/webhook/paystack
```

## Environment Variables

Make sure these are set in your `.env` file:

```env
# Backend URL (for production)
BACKEND_URL=https://your-domain.com
PORT=3000

# Paystack Keys
PAYSTACK_SECRET_KEY=sk_test_... # or sk_live_... for production
PAYSTACK_PUBLIC_KEY=pk_test_... # or pk_live_... for production
```

## Security Note

The webhook handler currently has a TODO for signature verification. For production, you should:

1. Verify the Paystack webhook signature
2. Only process webhooks from Paystack IPs
3. Use HTTPS for production webhooks

## Alternative: Booking Confirmation Endpoint

If you prefer to use the booking confirmation endpoint instead:

**Endpoint:** `POST /api/v1/bookings/confirm`

**Request Body:**
```json
{
  "transaction_reference": "TXN-1234567890-ABC12345",
  "payment_status": "success"
}
```

This endpoint can be called:
- From the mobile app after payment
- From a webhook handler
- Manually for testing

