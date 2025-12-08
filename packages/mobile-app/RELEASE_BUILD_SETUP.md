# Release Build Setup Guide - Google Sign-In & FCM

This guide will help you configure Google Sign-In and Firebase Cloud Messaging (FCM) to work properly in release APK builds.

## 📋 Table of Contents

1. [Prerequisites](#prerequisites)
2. [Step 1: Get SHA-1 and SHA-256 Fingerprints](#step-1-get-sha-1-and-sha-256-fingerprints)
3. [Step 2: Add Fingerprints to Firebase Console](#step-2-add-fingerprints-to-firebase-console)
4. [Step 3: Enable Google Sign-In in Firebase](#step-3-enable-google-sign-in-in-firebase)
5. [Step 4: Download Updated google-services.json](#step-4-download-updated-google-servicesjson)
6. [Step 5: Set Up Release Keystore (Recommended)](#step-5-set-up-release-keystore-recommended)
7. [Step 6: Configure Release Signing](#step-6-configure-release-signing)
8. [Step 7: Verify Configuration](#step-7-verify-configuration)
9. [Troubleshooting](#troubleshooting)

---

## Prerequisites

- Firebase project created: `passpro-app`
- Android app added to Firebase with package name: `com.passpro.mobileapp`
- `google-services.json` file already in place
- Access to Firebase Console
- Java JDK installed (for keytool commands)

---

## Step 1: Get SHA-1 and SHA-256 Fingerprints

You need to get the certificate fingerprints that will be used to sign your release APK. There are two scenarios:

### Option A: Using Debug Keystore (Current Setup - For Testing)

If you're currently using debug keys (which is the default), get the debug fingerprints:

#### Windows:
```powershell
cd %USERPROFILE%\.android
keytool -list -v -keystore debug.keystore -alias androiddebugkey -storepass android -keypass android
```

#### Mac/Linux:
```bash
cd ~/.android
keytool -list -v -keystore debug.keystore -alias androiddebugkey -storepass android -keypass android
```

**Look for:**
- `SHA1: XX:XX:XX:XX...` (copy this)
- `SHA256: XX:XX:XX:XX...` (copy this)

### Option B: Using Release Keystore (Recommended for Production)

If you have a release keystore, get fingerprints from it:

```bash
keytool -list -v -keystore /path/to/your/release-key.jks -alias your-key-alias
```

**Enter your keystore password when prompted**, then copy:
- `SHA1: XX:XX:XX:XX...`
- `SHA256: XX:XX:XX:XX...`

### Option C: Get Fingerprints from Existing APK

If you've already built a release APK:

```bash
# Get SHA-1
keytool -printcert -jarfile app-release.apk | grep SHA1

# Get SHA-256
keytool -printcert -jarfile app-release.apk | grep SHA256
```

---

## Step 2: Add Fingerprints to Firebase Console

1. **Go to Firebase Console**
   - Visit: https://console.firebase.google.com/
   - Select your project: **passpro-app**

2. **Navigate to Project Settings**
   - Click the gear icon ⚙️ next to "Project Overview"
   - Select **"Project settings"**

3. **Select Your Android App**
   - Scroll down to **"Your apps"** section
   - Click on your Android app (package: `com.passpro.mobileapp`)

4. **Add SHA Certificate Fingerprints**
   - Scroll to **"SHA certificate fingerprints"** section
   - Click **"Add fingerprint"** button
   - Paste your **SHA-1** fingerprint
   - Click **"Save"**
   - Click **"Add fingerprint"** again
   - Paste your **SHA-256** fingerprint
   - Click **"Save"**

   **Note:** You can add multiple fingerprints (e.g., one for debug, one for release)

5. **Verify**
   - You should see both SHA-1 and SHA-256 listed
   - They should match the fingerprints you copied

---

## Step 3: Enable Google Sign-In in Firebase

1. **Navigate to Authentication**
   - In Firebase Console, go to **"Authentication"** (left sidebar)
   - Click on **"Sign-in method"** tab

2. **Enable Google Sign-In**
   - Find **"Google"** in the list of sign-in providers
   - Click on it
   - Toggle **"Enable"** switch to ON
   - Enter a **Project support email** (your email)
   - Click **"Save"**

3. **Configure OAuth Consent Screen (if needed)**
   - If prompted, configure the OAuth consent screen in Google Cloud Console
   - This is usually auto-configured, but you may need to:
     - Set app name, user support email
     - Add authorized domains
     - Save and continue

---

## Step 4: Download Updated google-services.json

After adding SHA fingerprints, you need to download the updated `google-services.json`:

1. **In Firebase Console → Project Settings**
2. **Scroll to "Your apps" section**
3. **Click on your Android app**
4. **Click "google-services.json" download button**
5. **Replace the existing file:**
   - Location: `packages/mobile-app/android/app/google-services.json`
   - **Important:** Replace the entire file, don't merge

6. **Verify the file contains OAuth clients:**
   - Open `google-services.json`
   - Look for `"oauth_client"` array (should not be empty)
   - Should contain entries like:
     ```json
     "oauth_client": [
       {
         "client_id": "...",
         "client_type": 1,
         "android_info": {
           "package_name": "com.passpro.mobileapp",
           "certificate_hash": "YOUR_SHA1_HERE"
         }
       },
       {
         "client_id": "...",
         "client_type": 3
       }
     ]
     ```

---

## Step 5: Set Up Release Keystore (Recommended)

For production apps, you should use a release keystore instead of debug keys.

### Create a Release Keystore

1. **Create the keystore file:**
   ```bash
   keytool -genkey -v -keystore ~/release-key.jks -keyalg RSA -keysize 2048 -validity 10000 -alias release
   ```

2. **Fill in the prompts:**
   - **Keystore password:** (create a strong password - save it securely!)
   - **Re-enter password:** (confirm)
   - **First and last name:** Your name or company name
   - **Organizational unit:** (optional)
   - **Organization:** Your company name
   - **City:** Your city
   - **State:** Your state/province
   - **Country code:** Two-letter code (e.g., NG, US, GB)

3. **Verify the keystore:**
   ```bash
   keytool -list -v -keystore ~/release-key.jks -alias release
   ```

4. **Get SHA fingerprints from release keystore:**
   ```bash
   keytool -list -v -keystore ~/release-key.jks -alias release
   ```
   - Copy SHA-1 and SHA-256
   - **Add these to Firebase Console** (Step 2)

5. **Store keystore securely:**
   - Save the keystore file in a secure location
   - **Never commit it to Git!**
   - Save the password securely (password manager)
   - **If you lose the keystore, you cannot update your app on Play Store!**

### Create key.properties File

Create a file to store keystore information (this file should NOT be committed to Git):

1. **Create `android/key.properties`:**
   ```properties
   storePassword=your-keystore-password
   keyPassword=your-key-password
   keyAlias=release
   storeFile=../release-key.jks
   ```

   **Note:** Adjust `storeFile` path to match where you saved your keystore.

2. **Add to .gitignore:**
   - Add `android/key.properties` to `.gitignore`
   - Add `release-key.jks` to `.gitignore`

---

## Step 6: Configure Release Signing

Update `android/app/build.gradle.kts` to use your release keystore:

1. **Open `android/app/build.gradle.kts`**

2. **Add keystore loading at the top (after plugins):**
   ```kotlin
   plugins {
       id("com.android.application")
       id("kotlin-android")
       id("dev.flutter.flutter-gradle-plugin")
       id("com.google.gms.google-services")
   }

   // Load keystore properties
   val keystorePropertiesFile = rootProject.file("key.properties")
   val keystoreProperties = java.util.Properties()
   if (keystorePropertiesFile.exists()) {
       keystoreProperties.load(java.io.FileInputStream(keystorePropertiesFile))
   }
   ```

3. **Update buildTypes section:**
   ```kotlin
   buildTypes {
       release {
           // Use release keystore if available, otherwise use debug
           if (keystorePropertiesFile.exists()) {
               signingConfig = signingConfigs.getByName("release")
           } else {
               // Fallback to debug for development
               signingConfig = signingConfigs.getByName("debug")
           }
       }
   }
   ```

4. **Add signingConfigs section (before buildTypes):**
   ```kotlin
   signingConfigs {
       create("release") {
           if (keystorePropertiesFile.exists()) {
               keyAlias = keystoreProperties["keyAlias"] as String
               keyPassword = keystoreProperties["keyPassword"] as String
               storeFile = file(keystoreProperties["storeFile"] as String)
               storePassword = keystoreProperties["storePassword"] as String
           }
       }
   }

   buildTypes {
       // ... (as above)
   }
   ```

**Complete example of the updated section:**
```kotlin
android {
    namespace = "com.passpro.mobileapp"
    compileSdk = flutter.compileSdkVersion
    ndkVersion = flutter.ndkVersion

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = JavaVersion.VERSION_17.toString()
    }

    defaultConfig {
        applicationId = "com.passpro.mobileapp"
        minSdk = flutter.minSdkVersion
        targetSdk = flutter.targetSdkVersion
        versionCode = flutter.versionCode
        versionName = flutter.versionName
    }

    signingConfigs {
        create("release") {
            if (keystorePropertiesFile.exists()) {
                keyAlias = keystoreProperties["keyAlias"] as String
                keyPassword = keystoreProperties["keyPassword"] as String
                storeFile = file(keystoreProperties["storeFile"] as String)
                storePassword = keystoreProperties["storePassword"] as String
            }
        }
    }

    buildTypes {
        release {
            if (keystorePropertiesFile.exists()) {
                signingConfig = signingConfigs.getByName("release")
            } else {
                signingConfig = signingConfigs.getByName("debug")
            }
        }
    }
}
```

--

## Step 7: Verify Configuration

### 7.1 Verify google-services.json

1. **Check file exists:**
   ```bash
   ls -la packages/mobile-app/android/app/google-services.json
   ```

2. **Verify OAuth clients are present:**
   ```bash
   # On Mac/Linux
   cat packages/mobile-app/android/app/google-services.json | grep -A 5 "oauth_client"
   
   # On Windows (PowerShell)
   Get-Content packages/mobile-app/android/app/google-services.json | Select-String -Pattern "oauth_client" -Context 0,5
   ```

   Should show non-empty `oauth_client` array.

### 7.2 Clean and Rebuild

```bash
cd packages/mobile-app
flutter clean
flutter pub get
flutter build apk --release
```

### 7.3 Test Google Sign-In

1. **Install the release APK:**
   ```bash
   # Install on connected device
   adb install build/app/outputs/flutter-apk/app-release.apk
   ```

2. **Test Google Sign-In:**
   - Open the app
   - Go to login screen
   - Tap "Sign in with Google"
   - Should open Google sign-in flow
   - Should successfully authenticate

### 7.4 Test FCM (Push Notifications)

1. **Check FCM token is generated:**
   - Look for logs: `FCM Token: <token>`
   - Token should be sent to your backend

2. **Send a test notification:**
   - Use Firebase Console → Cloud Messaging
   - Send a test message to your FCM token
   - App should receive the notification

---

## Troubleshooting

### Issue: Google Sign-In shows "DEVELOPER_ERROR"

**Solution:**
1. Verify SHA-1/SHA-256 are added to Firebase Console
2. Download updated `google-services.json` after adding fingerprints
3. Ensure `oauth_client` array is not empty in `google-services.json`
4. Clean and rebuild: `flutter clean && flutter build apk --release`

### Issue: "10:" error when signing in with Google

**Solution:**
- This usually means SHA-1 mismatch
- Double-check fingerprints match exactly (no spaces, correct format)
- Ensure you're using the same keystore that was used to build the APK

### Issue: FCM not working in release build

**Solution:**
1. Verify `google-services.json` is in correct location
2. Check Firebase plugins are applied in `build.gradle.kts`
3. Ensure app is properly signed
4. Check logs for FCM initialization errors

### Issue: Can't find keytool command

**Solution:**
- **Windows:** Add Java JDK `bin` folder to PATH, or use full path:
  ```powershell
  "C:\Program Files\Java\jdk-XX\bin\keytool.exe" -list -v ...
  ```
- **Mac/Linux:** Install Java JDK:
  ```bash
  # Mac (with Homebrew)
  brew install openjdk
  
  # Linux (Ubuntu/Debian)
  sudo apt-get install openjdk-17-jdk
  ```

### Issue: Keystore password forgotten

**Solution:**
- If you lose the keystore password, you **cannot** update your app on Play Store
- You'll need to create a new app listing
- **Always backup your keystore and password securely!**

### Issue: Build fails with "signingConfig not found"

**Solution:**
- Ensure `signingConfigs` block is defined before `buildTypes`
- Check `key.properties` file exists and has correct paths
- Verify keystore file path is correct

---

## Quick Reference Commands

### Get SHA-1/SHA-256 from Debug Keystore
```bash
# Windows
cd %USERPROFILE%\.android
keytool -list -v -keystore debug.keystore -alias androiddebugkey -storepass android -keypass android

# Mac/Linux
cd ~/.android
keytool -list -v -keystore debug.keystore -alias androiddebugkey -storepass android -keypass android
```

### Get SHA-1/SHA-256 from Release Keystore
```bash
keytool -list -v -keystore /path/to/release-key.jks -alias release
```

### Create Release Keystore
```bash
keytool -genkey -v -keystore ~/release-key.jks -keyalg RSA -keysize 2048 -validity 10000 -alias release
```

### Build Release APK
```bash
cd packages/mobile-app
flutter clean
flutter pub get
flutter build apk --release
```

### Install Release APK
```bash
adb install build/app/outputs/flutter-apk/app-release.apk
```

---

## Checklist

Before releasing to production, ensure:

- [ ] SHA-1 fingerprint added to Firebase Console
- [ ] SHA-256 fingerprint added to Firebase Console
- [ ] Google Sign-In enabled in Firebase Authentication
- [ ] Updated `google-services.json` downloaded and replaced
- [ ] `oauth_client` array is not empty in `google-services.json`
- [ ] Release keystore created and secured
- [ ] `key.properties` configured (if using release keystore)
- [ ] `build.gradle.kts` updated with signing config
- [ ] Release APK builds successfully
- [ ] Google Sign-In tested and working
- [ ] FCM tested and working
- [ ] Keystore and password backed up securely

---

## Additional Resources

- [Firebase Android Setup](https://firebase.google.com/docs/android/setup)
- [Google Sign-In for Android](https://developers.google.com/identity/sign-in/android/start)
- [Flutter Release Build Guide](https://docs.flutter.dev/deployment/android)
- [Android App Signing](https://developer.android.com/studio/publish/app-signing)

---

## Support

If you encounter issues not covered here:

1. Check Firebase Console for error messages
2. Review Flutter build logs for detailed errors
3. Verify all configuration files are correct
4. Test with debug build first to isolate issues

---

**Last Updated:** 2024
**App Package:** com.passpro.mobileapp
**Firebase Project:** passpro-app

