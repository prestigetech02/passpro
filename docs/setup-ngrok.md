# Ngrok Setup for Paystack Webhook Testing

## Quick Setup Options:

### Option 1: Using npx (No Installation Required - Recommended)
```powershell
npx ngrok http 8000
```

### Option 2: Download and Install
1. Go to https://ngrok.com/download
2. Download for Windows
3. Extract ngrok.exe to a folder in your PATH (or current directory)
4. Run: `ngrok http 8000`

### Option 3: Using Chocolatey (if installed)
```powershell
choco install ngrok
ngrok http 8000
```

## After Starting Ngrok:

1. **Copy the HTTPS URL** from ngrok output (looks like: `https://abc123.ngrok.io`)
2. **Update Paystack Webhook URL** to: `https://your-ngrok-url.ngrok.io/api/v1/payments/webhook/paystack`
3. **Keep ngrok running** while testing

## Important Notes:

- The ngrok URL changes each time you restart (unless you have a paid account)
- You need to update Paystack webhook URL each time ngrok restarts
- Keep the terminal with ngrok running while testing
- Make sure your backend is running on port 8000

## Testing:

1. Start your backend: `cd packages/backend-laravel && php artisan serve`
2. Start ngrok: `ngrok http 8000`
3. Copy the HTTPS URL from ngrok
4. Update Paystack webhook URL
5. Make a test payment
6. Check backend logs for webhook receipt

