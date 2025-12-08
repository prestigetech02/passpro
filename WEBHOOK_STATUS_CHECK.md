# Webhook Status Check

## ✅ What's Working:
- Ngrok tunnel is active and receiving webhooks
- POST requests to `/api/v1/payments/webhook/paystack` are returning `200 OK`
- Paystack is successfully sending webhook events

## 🔍 What to Check:

### 1. Backend Console Logs
When a webhook is received, you should see these logs in your backend console:

```
🔔 Webhook received: { event: 'charge.success', reference: 'PSK-...', ... }
✅ Charge success event: PSK-...
🔍 Verification result: { success: true, status: 'success', ... }
📝 Found transaction in DB: { id: '...', currentStatus: 'pending', ... }
✅ Transaction status updated to success
🎫 Found existing purchases: X
✅ Updated X purchases to paid status
✅ Notification sent to user
```

### 2. Database Check
After a webhook is received, check your database:
- **Transactions table**: Status should change from `pending` to `success`
- **Ticket Purchases table**: Status should change from `pending` to `paid`
- **QR codes**: Should be generated for tickets

### 3. If Logs Show Errors
If you see errors in the logs, common issues:
- Transaction not found (reference mismatch)
- Missing purchases
- Database connection issues
- Notification service errors

### 4. Test Payment Flow
1. Make a test payment through your app
2. Watch backend logs for webhook processing
3. Check database for status updates
4. Verify notifications are sent

## Next Steps:
If webhooks are being received but transactions aren't updating, check:
1. Are the transaction references matching?
2. Are purchases being found?
3. Are there any errors in the webhook handler?

