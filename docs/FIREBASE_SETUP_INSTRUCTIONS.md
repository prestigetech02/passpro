# Firebase Setup Instructions

## Prerequisites
✅ Firebase project created

## Step 1: Add Firebase to Android App

### 1.1 Download `google-services.json`
1. Go to [Firebase Console](https://console.firebase.google.com/)
2. Select your project
3. Click the Android icon (or "Add app" > Android)
4. Enter package name: `com.passpro.mobileapp`
5. Download `google-services.json`
6. Place it in: `packages/mobile-app/android/app/google-services.json`

### 1.2 Update Android Build Files

The build files have been updated to include Google Services plugin. Make sure:
- `packages/mobile-app/android/build.gradle.kts` includes the Google Services classpath
- `packages/mobile-app/android/app/build.gradle.kts` applies the Google Services plugin

## Step 2: Add Firebase to iOS App

### 2.1 Download `GoogleService-Info.plist`
1. In Firebase Console, click the iOS icon (or "Add app" > iOS)
2. Enter bundle ID: `com.passpro.mobileapp` (or your iOS bundle ID)
3. Download `GoogleService-Info.plist`
4. Place it in: `packages/mobile-app/ios/Runner/GoogleService-Info.plist`

### 2.2 Add to Xcode Project
1. Open `packages/mobile-app/ios/Runner.xcworkspace` in Xcode
2. Right-click on `Runner` folder in Project Navigator
3. Select "Add Files to Runner..."
4. Select `GoogleService-Info.plist`
5. Make sure "Copy items if needed" is checked
6. Click "Add"

## Step 3: Configure Backend Service Account

### 3.1 Generate Service Account Key
1. In Firebase Console, go to Project Settings (gear icon)
2. Click "Service accounts" tab
3. Click "Generate new private key"
4. Download the JSON file (e.g., `serviceAccountKey.json`)

### 3.2 Add to Backend

**Option 1: File Path (Recommended for local development)**
1. Place the JSON file in `packages/backend-laravel/` directory (or configure path in `.env`)
2. Add to `packages/backend-laravel/.env`:
```env
FCM_SERVICE_ACCOUNT_PATH=./serviceAccountKey.json
```

**Option 2: JSON String (Recommended for production)**
1. Convert the JSON file to a single-line string (remove all newlines)
2. Add to `packages/backend-laravel/.env`:
```env
FCM_SERVICE_ACCOUNT={"type":"service_account","project_id":"your-project-id",...}
```

## Step 4: Verify Setup

### 4.1 Test Mobile App
1. Run the app: `cd packages/mobile-app && flutter run`
2. Check logs for: `✅ FCM Service initialized successfully`
3. Check logs for: `FCM Token: <your-token>`

### 4.2 Test Backend
1. Start backend server
2. Check logs for: `✅ FCM initialized successfully`

### 4.3 Test Login Alerts
1. Login from Device A
2. Login from Device B (with same account)
3. Device A should receive a notification about the new login

## Troubleshooting

### Android: "google-services.json not found"
- Make sure the file is in `android/app/` directory
- Clean and rebuild: `flutter clean && flutter pub get`

### iOS: "GoogleService-Info.plist not found"
- Make sure the file is added to Xcode project
- Check that it's in the `Runner` target

### Backend: "FCM not initialized"
- Check that service account path is correct
- Verify JSON format is valid
- Check file permissions

### No FCM Token
- Check notification permissions are granted
- Verify Firebase project is correctly configured
- Check device internet connection

