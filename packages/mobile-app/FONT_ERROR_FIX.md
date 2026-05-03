# Fix: Google Fonts Loading Error

## Problem
The Android emulator can't download Google Fonts from the internet:
```
Failed host lookup: 'fonts.gstatic.com' (OS Error: No address associated with hostname, errno = 7)
```

## Why This Happens
1. **Emulator has no internet access** - Most common cause
2. **DNS resolution failing** - Emulator can't resolve `fonts.gstatic.com`
3. **Network configuration issue** - Emulator network settings incorrect

## Solutions

### Solution 1: Fix Emulator Internet Access (Recommended)

#### Check Emulator Internet:
1. Open Android Emulator
2. Open Chrome browser in emulator
3. Try to visit `google.com`
4. If it doesn't load, the emulator has no internet

#### Fix Internet Access:

**Option A: Restart Emulator with Internet**
1. Close the emulator
2. Open Android Studio → AVD Manager
3. Click the dropdown arrow next to your emulator
4. Select "Cold Boot Now"
5. Wait for emulator to start
6. Check internet in Chrome

**Option B: Configure DNS**
1. In emulator, go to Settings → Network & Internet → Wi-Fi
2. Long press on "AndroidWifi"
3. Select "Modify network"
4. Advanced options → IP settings → Static
5. Set DNS 1: `8.8.8.8` (Google DNS)
6. Set DNS 2: `8.8.4.4`
7. Save and reconnect

**Option C: Use Different Emulator**
- Try creating a new emulator with different settings
- Use a physical device instead (has real internet)

### Solution 2: Use Offline Fonts (Best for Development)

Download fonts locally and use them instead of Google Fonts:

1. **Download Raleway font files:**
   - Go to: https://fonts.google.com/specimen/Raleway
   - Download the font family
   - Extract the `.ttf` files

2. **Add fonts to project:**
   ```
   packages/mobile-app/assets/fonts/
     - Raleway-Regular.ttf
     - Raleway-Medium.ttf
     - Raleway-SemiBold.ttf
     - Raleway-Bold.ttf
   ```

3. **Update `pubspec.yaml`:**
   ```yaml
   flutter:
     uses-material-design: true
     
     assets:
       - assets/images/
       - assets/icons/
     
     fonts:
       - family: Raleway
         fonts:
           - asset: assets/fonts/Raleway-Regular.ttf
           - asset: assets/fonts/Raleway-Medium.ttf
             weight: 500
           - asset: assets/fonts/Raleway-SemiBold.ttf
             weight: 600
           - asset: assets/fonts/Raleway-Bold.ttf
             weight: 700
   ```

4. **Update `app_theme.dart`:**
   Replace `GoogleFonts.raleway()` with regular `TextStyle`:
   ```dart
   // Instead of:
   textTheme: GoogleFonts.ralewayTextTheme(...)
   
   // Use:
   textTheme: ThemeData.light().textTheme.copyWith(
     fontFamily: 'Raleway',
   )
   ```

### Solution 3: Add Fallback Font (Quick Fix)

Modify the theme to use a fallback when Google Fonts fail:

```dart
static TextStyle get heading1 {
  try {
    return GoogleFonts.raleway(
      fontSize: 32,
      fontWeight: FontWeight.bold,
      color: textPrimary,
    );
  } catch (e) {
    // Fallback to system font if Google Fonts fail
    return const TextStyle(
      fontSize: 32,
      fontWeight: FontWeight.bold,
      color: textPrimary,
      fontFamily: 'Roboto', // System font
    );
  }
}
```

### Solution 4: Pre-load Fonts (Advanced)

Configure Google Fonts to cache fonts:

```dart
// In main.dart, before runApp()
void main() async {
  WidgetsFlutterBinding.ensureInitialized();
  
  // Pre-load Google Fonts
  try {
    await GoogleFonts.pendingFonts([
      GoogleFonts.raleway(),
    ]);
  } catch (e) {
    print('Warning: Could not pre-load fonts: $e');
  }
  
  runApp(const MyApp());
}
```

## Quick Test

### Check Emulator Internet:
```bash
# In emulator terminal (adb shell)
ping -c 3 google.com
```

If ping fails, the emulator has no internet.

### Test DNS:
```bash
# In emulator terminal
nslookup fonts.gstatic.com
```

If this fails, DNS is the issue.

## Recommended Approach

**For Development:**
- Use **Solution 2** (Offline Fonts) - Most reliable
- Fonts work offline, faster app startup
- No network dependency

**For Production:**
- Keep Google Fonts (works fine on real devices)
- Add fallback fonts for offline scenarios

## Temporary Workaround

The app will still work - it will just use the system default font instead of Raleway. The error is non-fatal, just a warning.

To suppress the error temporarily, you can catch it in the theme file, but the best solution is to fix the emulator's internet or use offline fonts.
