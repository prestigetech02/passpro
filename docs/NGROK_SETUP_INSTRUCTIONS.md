# Ngrok Setup Instructions for Paystack Webhooks

## Step 1: Start Ngrok

Open a **NEW terminal window** and run:

```powershell
cd C:\Users\USER\Desktop\passpro
npx ngrok http 3000
```

**OR** if you have ngrok installed globally:
```powershell
ngrok http 3000
```

## Step 2: Get Your Public URL

After ngrok starts, you'll see output like this:

```
Forwarding   https://abc123xyz.ngrok.io -> http://localhost:3000
```

**Copy the HTTPS URL** (the one starting with `https://`)

## Step 3: Update Paystack Webhook URL

1. Go to your Paystack Dashboard
2. Navigate to Settings → API Keys & Webhooks
3. Find **"Test Webhook URL"** field
4. Enter: `https://YOUR-NGROK-URL.ngrok.io/api/v1/payments/webhook/paystack`
   - Replace `YOUR-NGROK-URL` with the URL from Step 2
   - Example: `https://abc123xyz.ngrok.io/api/v1/payments/webhook/paystack`
5. Click **Save**

## Step 4: Verify Setup

1. Make sure your backend is running on port 3000
2. Keep ngrok running (don't close that terminal)
3. Make a test payment
4. Check your backend logs - you should see:
   - `🔔 Webhook received`
   - `✅ Charge success event`
   - `📝 Found transaction in DB`
   - `✅ Transaction status updated to success`

## Important Notes:

⚠️ **The ngrok URL changes each time you restart ngrok** (unless you have a paid account with a static domain)

⚠️ **You must update Paystack webhook URL** each time you restart ngrok

⚠️ **Keep ngrok running** while testing - if you close it, webhooks will fail

## Alternative: Use Ngrok Web Interface

You can also view your ngrok URL by opening:
**http://localhost:4040** in your browser

This shows the ngrok dashboard with your public URL.

## Testing the Webhook

After setup, you can test by:
1. Making a test payment through your app
2. Checking backend console logs for webhook messages
3. Verifying the transaction status in your database changes from "pending" to "success"

