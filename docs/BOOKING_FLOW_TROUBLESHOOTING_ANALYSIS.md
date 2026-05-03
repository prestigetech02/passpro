# Booking Flow Troubleshooting Analysis

## 🔍 Issues Identified

### Issue 1: Missing Transaction Reference in API Call
**Symptom:** Mobile app logs show:
```
GET http://192.168.0.178:5000/api/v1/payments/transaction/
Status Code: 404
Response: {message: Route not found}
```

**Root Cause:**
- The route is defined as: `GET /api/v1/payments/transaction/:reference` (requires reference parameter)
- The mobile app is calling: `/api/v1/payments/transaction/` (with trailing slash, NO reference)
- This happens when the `reference` parameter passed to `onPaymentSuccess` callback is `null` or empty

**Location:**
- `packages/mobile-app/lib/features/events/presentation/screens/ticket_selection_screen.dart:1278`
- The `reference` variable in the callback might be null/empty when polling starts

**Flow Analysis:**
1. Booking is created → returns `transaction_reference` in response
2. PaymentWebViewScreen is opened with `reference: transactionReference`
3. Payment succeeds → `onPaymentSuccess(reference)` is called
4. If `reference` is null/empty, polling fails with 404

---

### Issue 2: Webhook Endpoint Returning 404
**Symptom:** ngrok logs show:
```
POST /api/v1/payments/webhook/paystack 404 Not Found
```

**Root Cause:**
- ngrok is forwarding to `http://localhost:80`
- Backend server is running on port `5000` (from server.ts: `const PORT = process.env.PORT || 5000`)
- Port mismatch: ngrok → port 80, backend → port 5000

**Impact:**
- Paystack webhooks cannot reach the backend
- Transactions remain in "pending" status
- Mobile app polling never finds "success" status
- App navigates to success screen without transaction ID

---

### Issue 3: App Navigating to Success Without Transaction ID
**Symptom:** App shows success screen but `transactionReference` is missing/null

**Root Cause Chain:**
1. Payment completes in WebView
2. `onPaymentSuccess` callback is triggered, but `reference` might be null
3. Polling fails because reference is missing (404 errors)
4. After 15 polling attempts, app gives up and navigates to success screen
5. Success screen receives null/empty reference

**Location:**
- `packages/mobile-app/lib/features/events/presentation/screens/ticket_selection_screen.dart:1319-1325`
- After polling completes, it navigates regardless of whether webhook was confirmed

---

## 🔧 Code Flow Analysis

### Expected Flow:
1. User books tickets → `POST /api/v1/bookings`
2. Backend creates transaction and returns `transaction_reference`
3. Mobile app opens PaymentWebViewScreen with reference
4. User completes payment on Paystack
5. Paystack sends webhook to `POST /api/v1/payments/webhook/paystack`
6. Backend processes webhook, updates transaction status to "success"
7. Mobile app polls `GET /api/v1/payments/transaction/:reference`
8. When status is "success", app navigates to receipt screen

### Actual Flow (Broken):
1. ✅ User books tickets → `POST /api/v1/bookings` (works)
2. ✅ Backend creates transaction and returns `transaction_reference` (works)
3. ✅ Mobile app opens PaymentWebViewScreen with reference (works)
4. ✅ User completes payment on Paystack (works)
5. ❌ Paystack sends webhook → **404 Not Found** (ngrok port mismatch)
6. ❌ Transaction stays "pending" in database
7. ❌ Mobile app polls with empty/null reference → **404 Not Found**
8. ❌ After 15 failed attempts, app navigates to success screen without reference

---

## 📋 Detailed Findings

### 1. Reference Extraction in Mobile App
**File:** `packages/mobile-app/lib/features/events/presentation/screens/ticket_selection_screen.dart:1205-1207`

```dart
final transactionReference = bookingData['payment']?['reference'] as String? ??
    bookingData['transaction_reference'] as String? ??
    bookingData['reference'] as String?;
```

**Backend Response Structure** (from `bookingController.ts:271-308`):
```typescript
{
  success: true,
  data: {
    transaction_reference: transaction.reference,  // ✅ This exists
    payment: {
      reference: paymentResult.reference,        // ✅ This exists
      authorization_url: paymentResult.authorizationUrl,
    }
  }
}
```

**Analysis:** The reference extraction should work, but might fail if:
- Response structure is different than expected
- `payment` object is missing
- Reference is null in backend response

---

### 2. PaymentWebViewScreen Reference Handling
**File:** `packages/mobile-app/lib/features/payments/presentation/screens/payment_webview_screen.dart:494-546`

The `_triggerSuccess` method uses:
- Extracted reference from URL/JavaScript (if available)
- Falls back to `widget.reference` (passed when creating screen)

**Issue:** If both are null/empty, callback receives empty string, causing 404 in polling.

---

### 3. Backend Route Registration
**File:** `packages/backend/src/server.ts:86`
```typescript
app.use('/api/v1/payments', paymentRoutes);
```

**File:** `packages/backend/src/routes/paymentRoutes.ts:28`
```typescript
router.get('/transaction/:reference', getTransactionStatusHandler);
```

**Analysis:** Route is correctly registered. Issue is that mobile app calls it without reference parameter.

---

### 4. Webhook Route Registration
**File:** `packages/backend/src/routes/paymentRoutes.ts:42`
```typescript
router.post('/webhook/paystack', paystackWebhookHandler);
```

**Analysis:** Route exists, but ngrok is forwarding to wrong port.

---

## 🎯 Root Causes Summary

1. **Primary Issue:** ngrok port mismatch (port 80 vs port 5000)
   - Webhooks cannot reach backend
   - Transactions never get updated to "success"

2. **Secondary Issue:** Null/empty reference in polling
   - When `onPaymentSuccess` is called with null reference
   - API call becomes `/transaction/` instead of `/transaction/:reference`
   - Results in 404 errors

3. **Tertiary Issue:** App navigates to success even when polling fails
   - No validation that webhook was confirmed
   - No validation that reference exists before navigation

---

## 🔍 Verification Needed

1. **Check ngrok configuration:**
   - What port is ngrok forwarding to?
   - Should be: `ngrok http 5000` (not port 80)

2. **Check backend response:**
   - Verify `transaction_reference` is in booking response
   - Verify `payment.reference` is in booking response
   - Add logging to see what reference is passed to WebView

3. **Check PaymentWebViewScreen:**
   - What reference is being passed to `onPaymentSuccess` callback?
   - Is it null, empty, or valid?

4. **Check Paystack webhook URL:**
   - Is it configured to use ngrok URL?
   - Is the URL correct?

---

## 📝 Recommendations

### Immediate Fixes:

1. **Fix ngrok port:**
   ```bash
   ngrok http 5000
   ```
   Update Paystack webhook URL to use new ngrok URL

2. **Add null check in polling:**
   - Validate reference is not null/empty before polling
   - Use captured `transactionReference` instead of callback parameter

3. **Add validation before navigation:**
   - Only navigate to success if reference exists
   - Show error if polling fails after all attempts

### Long-term Improvements:

1. **Better error handling:**
   - Show user-friendly error messages
   - Allow retry if polling fails

2. **Fallback verification:**
   - If webhook fails, use direct Paystack verification API
   - Verify payment status directly from Paystack

3. **Logging improvements:**
   - Add more detailed logging in payment flow
   - Log reference values at each step

---

## 🧪 Testing Checklist

- [ ] Verify ngrok is forwarding to port 5000
- [ ] Verify Paystack webhook URL is correct
- [ ] Test webhook endpoint manually (POST to ngrok URL)
- [ ] Verify transaction_reference in booking response
- [ ] Test with null reference scenario
- [ ] Test with valid reference scenario
- [ ] Verify polling works with valid reference
- [ ] Verify app doesn't navigate if reference is missing

