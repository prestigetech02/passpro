# Firebase Cloud Messaging (FCM) Setup Guide

## Overview

Passpro uses Firebase Cloud Messaging (FCM) for push notifications across the platform.

## Backend Setup

### 1. Create Firebase Project

1. Go to [Firebase Console](https://console.firebase.google.com/)
2. Create a new project or select existing one
3. Enable Cloud Messaging API

### 2. Generate Service Account Key

1. Go to Project Settings > Service Accounts
2. Click "Generate new private key"
3. Download the JSON file

### 3. Configure Backend

You have two options:

#### Option 1: Service Account File Path (Recommended for local development)

1. Place the service account JSON file in your backend directory
2. Add to `.env`:
```env
FCM_SERVICE_ACCOUNT_PATH=./path/to/serviceAccountKey.json
```

#### Option 2: Service Account JSON String (Recommended for production)

1. Convert the JSON file to a single-line string
2. Add to `.env`:
```env
FCM_SERVICE_ACCOUNT={"type":"service_account","project_id":"...","private_key_id":"...","private_key":"...","client_email":"...","client_id":"...","auth_uri":"...","token_uri":"...","auth_provider_x509_cert_url":"...","client_x509_cert_url":"..."}
```

**Note:** For production environments like Heroku, use Option 2 as file paths may not be accessible.

### 4. Initialize FCM in Backend

FCM is automatically initialized when the server starts. Check server logs for:
```
✅ FCM initialized successfully
```

## Mobile App Setup

### 1. Add Firebase to Flutter Project

1. Add Firebase to your Flutter project following [official guide](https://firebase.flutter.dev/docs/overview)
2. Add `google-services.json` (Android) and `GoogleService-Info.plist` (iOS)

### 2. Request FCM Token

```dart
import 'package:firebase_messaging/firebase_messaging.dart';

final FirebaseMessaging _firebaseMessaging = FirebaseMessaging.instance;

// Request permission
NotificationSettings settings = await _firebaseMessaging.requestPermission(
  alert: true,
  badge: true,
  sound: true,
);

// Get FCM token
String? token = await _firebaseMessaging.getToken();

// Send token to backend
await apiClient.post('/api/v1/notifications/register-token', {
  'fcmToken': token,
});
```

### 3. Handle Notifications

```dart
// Foreground notifications
FirebaseMessaging.onMessage.listen((RemoteMessage message) {
  print('Got a message whilst in the foreground!');
  print('Message data: ${message.data}');
  
  if (message.notification != null) {
    print('Message also contained a notification: ${message.notification}');
    // Show local notification
  }
});

// Background notifications
Future<void> _firebaseMessagingBackgroundHandler(RemoteMessage message) async {
  await Firebase.initializeApp();
  print('Handling a background message: ${message.messageId}');
}
```

## Verifier App

The verifier app typically doesn't need push notifications, but you can add FCM support if needed for:
- Scan verification alerts
- System updates
- Admin notifications

## Testing

### Send Test Notification

Use the FCM service in backend:

```typescript
import { sendNotification } from './services/fcmService';

await sendNotification(
  'user-fcm-token',
  'Test Notification',
  'This is a test message',
  { type: 'test' }
);
```

### Test via Firebase Console

1. Go to Firebase Console > Cloud Messaging
2. Click "Send test message"
3. Enter FCM token
4. Send notification

## Topics

Subscribe users to topics for event-specific notifications:

```typescript
// Subscribe to event chat room
await subscribeToTopic(fcmToken, `chat_${eventId}`);

// Send notification to all subscribers
await sendTopicNotification(`chat_${eventId}`, 'New Message', 'Hello!');
```

## Best Practices

1. **Token Management**: Always update backend when FCM token changes
2. **Error Handling**: Handle invalid tokens and remove from database
3. **Rate Limiting**: Don't send too many notifications in short time
4. **User Preferences**: Respect user notification preferences
5. **Testing**: Test on both Android and iOS devices

## Troubleshooting

### FCM Not Initialized
- Check service account configuration
- Verify JSON format is correct
- Check file path (if using file path method)

### Notifications Not Received
- Verify FCM token is registered in backend
- Check device notification permissions
- Verify Firebase project configuration
- Check device internet connection

### Invalid Token Errors
- Tokens expire and need refresh
- Remove invalid tokens from database
- Request new token from device

