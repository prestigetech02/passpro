# FCM Testing Guide

## ✅ Setup Complete!

Your Firebase setup is complete:
- ✅ Android: `google-services.json` added
- ✅ iOS: `GoogleService-Info.plist` added  
- ✅ Backend: Service account configured
- ✅ Backend FCM initialized successfully

## Test Login Alerts

### Step 1: Test Mobile App FCM Token
1. Run the mobile app: `cd packages/mobile-app && flutter run`
2. Check logs for:
   ```
   ✅ FCM Service initialized successfully
   FCM Token: <your-token-here>
   ```

### Step 2: Test Login Flow
1. **Login from Device A:**
   - Login with your account
   - Check backend logs - should see device registered
   - FCM token should be saved to `user_devices` table

2. **Login from Device B (same account):**
   - Login with the same account from a different device
   - Device A should receive a push notification:
     - Title: "New Login Detected"
     - Body: "Your account was logged in from [device name]..."

### Step 3: Test Login Alerts Toggle
1. Go to Profile → Security → Login Alerts
2. Toggle it OFF
3. Login from another device - no notification should be sent
4. Toggle it back ON
5. Login from another device - notification should be sent

## Test Notification Sending (Backend)

You can test sending notifications directly from backend:

```typescript
import { sendNotification } from './services/fcmService';

// Get FCM token from user_devices table
const fcmToken = 'user-fcm-token-here';

await sendNotification(
  fcmToken,
  'Test Notification',
  'This is a test message from backend',
  { type: 'test', timestamp: new Date().toISOString() }
);
```

## Troubleshooting

### No FCM Token in Mobile App
- Check notification permissions are granted
- Verify `google-services.json` is in correct location
- Run `flutter clean && flutter pub get`

### No Notifications Received
- Verify FCM token is saved in `user_devices` table
- Check `login_alerts_enabled` is `true` in `users` table
- Verify backend FCM is initialized (check server logs)
- Check device has internet connection

### Backend FCM Not Initialized
- Verify `.env` has `FCM_SERVICE_ACCOUNT_PATH` set correctly
- Check service account JSON file exists and is valid
- Restart backend server

## Database Check

Verify data is being saved:

```sql
-- Check user devices
SELECT * FROM user_devices WHERE user_id = 'your-user-id';

-- Check login alerts setting
SELECT id, email, login_alerts_enabled FROM users WHERE id = 'your-user-id';
```

