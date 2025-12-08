# Payment Gateway Setup Guide

## Overview

Passpro supports multiple payment gateways:
- **Flutterwave** - Primary payment gateway
- **Paystack** - Alternative payment gateway

Users can choose their preferred payment method during checkout.

## Backend Configuration

### Flutterwave Setup

1. Sign up at [Flutterwave](https://flutterwave.com/)
2. Get your API keys from dashboard
3. Add to `.env`:

```env
FLW_PUBLIC_KEY=your-flutterwave-public-key
FLW_SECRET_KEY=your-flutterwave-secret-key
FLW_ENCRYPTION_KEY=your-flutterwave-encryption-key
```

### Paystack Setup

1. Sign up at [Paystack](https://paystack.com/)
2. Get your API keys from dashboard
3. Add to `.env`:

```env
PAYSTACK_PUBLIC_KEY=your-paystack-public-key
PAYSTACK_SECRET_KEY=your-paystack-secret-key
```

## Payment Flow

### 1. Initialize Payment

```typescript
// Backend
import { initializePayment } from './services/paymentService';

const result = await initializePayment('paystack', {
  amount: 5000,
  email: 'user@example.com',
  currency: 'NGN',
  metadata: {
    eventId: 'event-123',
    ticketId: 'ticket-456',
  },
});
```

### 2. Redirect User to Payment Page

```dart
// Mobile App
final result = await paymentService.initializePayment(
  provider: PaymentProvider.paystack,
  amount: 5000,
  email: userEmail,
);

if (result['success']) {
  final authUrl = result['authorizationUrl'];
  // Open URL in browser or WebView
  await launchUrl(Uri.parse(authUrl));
}
```

### 3. Verify Payment

```typescript
// Backend - After user returns from payment
import { verifyPayment } from './services/paymentService';

const verification = await verifyPayment('paystack', reference);
if (verification.success && verification.status === 'success') {
  // Update ticket purchase status
  // Send confirmation notification
}
```

## API Endpoints

### Initialize Payment
```
POST /api/v1/payments/initialize
Body: {
  provider: 'flutterwave' | 'paystack',
  amount: number,
  email: string,
  currency?: string,
  metadata?: object
}
```

### Verify Payment
```
POST /api/v1/payments/verify
Body: {
  provider: 'flutterwave' | 'paystack',
  transactionIdOrReference: string
}
```

### Get Available Providers
```
GET /api/v1/payments/providers
Response: {
  providers: ['flutterwave', 'paystack']
}
```

## Mobile App Integration

### Flutterwave

Use the `flutterwave_standard` package:

```dart
import 'package:flutterwave_standard/flutterwave.dart';

final flutterwave = Flutterwave(
  context: context,
  publicKey: publicKey,
  currency: "NGN",
  paymentOptions: "card, banktransfer, ussd",
  amount: amount.toString(),
  email: email,
  fullName: name,
  txRef: reference,
);
```

### Paystack

Use Paystack's web checkout or integrate their SDK:

```dart
// Open Paystack checkout URL
await launchUrl(Uri.parse(authorizationUrl));
```

## Webhook Setup

### Flutterwave Webhook

1. Configure webhook URL in Flutterwave dashboard
2. Handle webhook in backend:

```typescript
app.post('/api/v1/payments/webhook/flutterwave', async (req, res) => {
  // Verify webhook signature
  // Update payment status
  // Send notifications
});
```

### Paystack Webhook

1. Configure webhook URL in Paystack dashboard
2. Handle webhook in backend:

```typescript
app.post('/api/v1/payments/webhook/paystack', async (req, res) => {
  // Verify webhook signature
  // Update payment status
  // Send notifications
});
```

## Testing

### Flutterwave Test Cards

- **Successful**: 5531886652142950
- **Declined**: 4084084084084081
- **Insufficient Funds**: 5060666666666666669

### Paystack Test Cards

- **Successful**: 4084084084084081
- **Declined**: 5060666666666666669
- **Insufficient Funds**: 5060666666666666669

## Security

1. **Never expose secret keys** in frontend code
2. **Verify webhook signatures** before processing
3. **Use HTTPS** for all payment endpoints
4. **Validate amounts** server-side
5. **Log all transactions** for audit

## Commission Calculation

```typescript
const commission = amount * config.business.commissionRate;
const organizerAmount = amount - commission;
```

## Error Handling

```typescript
try {
  const result = await initializePayment(provider, data);
  if (!result.success) {
    // Handle initialization error
  }
} catch (error) {
  // Handle network/server errors
}
```

## Best Practices

1. Always verify payments server-side
2. Handle payment failures gracefully
3. Send confirmation emails after successful payment
4. Update ticket availability immediately
5. Log all payment attempts
6. Implement retry logic for failed payments
7. Support payment method switching

