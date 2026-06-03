# Firebase Quick Setup Guide

## ✅ You've Created the Firebase Project - Now Complete These Steps:

### Step 1: Add Android App to Firebase

1. Go to [Firebase Console](https://console.firebase.google.com/)
2. Select your project
3. Click the **Android icon** (or "Add app" → Android)
4. Enter package name: `com.passpro.mobileapp`
5. Download `google-services.json`
6. **Place the file here:** `packages/mobile-app/android/app/google-services.json`

### Step 2: Add iOS App to Firebase (if needed)

1. In Firebase Console, click the **iOS icon** (or "Add app" → iOS)
2. Enter bundle ID: `com.passpro.mobileapp` (or check your iOS bundle ID)
3. Download `GoogleService-Info.plist`
4. **Place the file here:** `packages/mobile-app/ios/Runner/GoogleService-Info.plist`
5. Open `packages/mobile-app/ios/Runner.xcworkspace` in Xcode
6. Drag `GoogleService-Info.plist` into the Runner folder in Xcode

### Step 3: Get Service Account Key for Backend

1. In Firebase Console → **Project Settings** (gear icon)
2. Go to **Service accounts** tab
3. Click **"Generate new private key"**
4. Download the JSON file (e.g., `serviceAccountKey.json`)

### Step 4: Configure Backend

**Create or update `packages/backend-laravel/.env`:**

```env
# Option 1: File path (for local development)
FCM_SERVICE_ACCOUNT_PATH=./serviceAccountKey.json

# OR Option 2: JSON string (for production - convert JSON to single line)
# FCM_SERVICE_ACCOUNT={"type":"service_account","project_id":"...","private_key":"..."}
```

**Place the service account JSON file in:** `packages/backend-laravel/storage/app/firebase/serviceAccountKey.json` (or configure path in `.env`)

### Step 5: Test It!

1. **Run the mobile app:**
   ```bash
   cd packages/mobile-app
   flutter clean
   flutter pub get
   flutter run
   ```

2. **Check logs for:**
   - `✅ FCM Service initialized successfully`
   - `FCM Token: <your-token>`

3. **Start backend:**
   ```bash
   cd packages/backend-laravel
   php artisan serve
   ```

4. **Check backend logs for:**
   - `✅ FCM initialized successfully`

5. **Test login alerts:**
   - Login from Device A
   - Login from Device B (same account)
   - Device A should receive a notification!

## 🎉 That's It!

Once you've added the config files, FCM will work automatically!

