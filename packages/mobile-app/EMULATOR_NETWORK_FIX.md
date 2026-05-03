# Fixing Android Emulator Network Issues (Cloudinary Images)

## Problem
Android emulator cannot resolve DNS for `res.cloudinary.com`, causing image loading failures.

## Solutions (Try in Order)

### 1. **Restart Emulator with Cold Boot** ⭐ (Most Common Fix)
1. Close the emulator completely
2. Open Android Studio
3. Go to **Tools > Device Manager** (or **AVD Manager**)
4. Click the **▼** dropdown next to your emulator
5. Select **"Cold Boot Now"**
6. Wait for emulator to fully start
7. Try loading images again

### 2. **Check Emulator DNS Settings**
1. Open emulator
2. Go to **Settings > Network & Internet > Advanced > Private DNS**
3. Set to: `8.8.8.8` (Google DNS) or `1.1.1.1` (Cloudflare DNS)
4. Restart emulator

### 3. **Use Physical Device** ⭐⭐⭐ (Best Solution)
Physical devices don't have DNS issues:
```bash
# Connect phone via USB
# Enable USB debugging on phone
flutter run
```

### 4. **Check Windows Firewall**
- Ensure Windows Defender Firewall allows Android emulator
- Check if antivirus is blocking network access

### 5. **Check Emulator Network Settings**
1. In Android Studio, go to **Tools > SDK Manager**
2. Click **SDK Tools** tab
3. Ensure **Android Emulator** is updated
4. Try creating a new emulator with different settings

### 6. **Use Different Emulator Image**
- Try using a different system image (e.g., Google Play vs. Google APIs)
- Some images have better network support

### 7. **Check Your Internet Connection**
- Ensure your computer has internet access
- Try accessing `https://res.cloudinary.com` in your browser
- If it works in browser but not emulator, it's an emulator DNS issue

## What We've Added

1. **Network Security Config** (`network_security_config.xml`)
   - Allows HTTPS connections to Cloudinary
   - Configured in `AndroidManifest.xml`

2. **Error Handling**
   - Images already have error widgets that show placeholders
   - App won't crash if images fail to load

## Testing

After applying fixes, test by:
1. Opening the app
2. Navigating to a screen with images (home, events, etc.)
3. Check if Cloudinary images load
4. If not, check logs for DNS errors

## Note

These errors are **harmless** - the app handles them gracefully with fallback images. They're just logged for debugging. On a physical device, images will load normally.
