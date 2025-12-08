# Backend Services

## Available Services

### FCM Service (`fcmService.ts`)
Firebase Cloud Messaging service for push notifications.

**Functions:**
- `initializeFCM()` - Initialize Firebase Admin SDK
- `sendNotification()` - Send notification to single device
- `sendMulticastNotification()` - Send notification to multiple devices
- `sendTopicNotification()` - Send notification to topic subscribers
- `subscribeToTopic()` - Subscribe device to topic
- `unsubscribeFromTopic()` - Unsubscribe device from topic

### Notification Service (`notificationService.ts`)
High-level notification service that integrates with FCM and database.

**Functions:**
- `sendUserNotification()` - Send notification to user
- `sendBulkNotification()` - Send notification to multiple users
- `sendEventNotification()` - Send notification to event attendees
- `sendChatNotification()` - Send notification to chat room subscribers

### Payment Service (`paymentService.ts`)
Payment processing service supporting Flutterwave and Paystack.

**Functions:**
- `initializePayment()` - Initialize payment with provider
- `verifyPayment()` - Verify payment transaction

**Supported Providers:**
- Flutterwave
- Paystack

### QR Code Service (`qrCodeService.ts`)
QR code generation and validation for tickets.

**Functions:**
- `generateTicketQRCode()` - Generate dynamic QR code
- `validateQRCodeOffline()` - Validate QR code offline
- `refreshQRCode()` - Refresh expired QR code

### Fraud Prevention Service (`fraudPreventionService.ts`)
Fraud detection and prevention for ticket validation.

**Functions:**
- `checkDuplicateUsage()` - Check for duplicate ticket scans
- `validateTicketWithFraudChecks()` - Comprehensive ticket validation
- `checkScalpingPatterns()` - Detect scalping patterns

### Redis Service (`config/redis.ts`)
Redis client and utilities for caching and Socket.io scaling.

**Functions:**
- `getRedisClient()` - Get Redis client instance
- `getRedisPubSubClients()` - Get pub/sub clients for Socket.io adapter
- `redisUtils.set()` - Set key-value with optional expiry
- `redisUtils.get()` - Get value by key
- `redisUtils.del()` - Delete key
- `redisUtils.hset()` - Set hash field
- `redisUtils.hget()` - Get hash field
- `redisUtils.publish()` - Publish to Redis channel
