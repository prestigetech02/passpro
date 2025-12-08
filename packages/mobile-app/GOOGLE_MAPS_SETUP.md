# Google Maps Setup Guide

## Overview
The "Get Directions" feature uses Google Maps to show event locations and provide directions. This guide will help you set up the necessary API keys.

## Step 1: Get Google Maps API Key

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project or select an existing one
3. Enable the following APIs:
   - **Maps SDK for Android**
   - **Maps SDK for iOS**
   - (Optional) **Geocoding API** - for better address-to-coordinates conversion

4. Create credentials:
   - Go to "APIs & Services" > "Credentials"
   - Click "Create Credentials" > "API Key"
   - Copy your API key

## Step 2: Configure Android

1. Open `android/app/src/main/AndroidManifest.xml`
2. Find the line with `YOUR_GOOGLE_MAPS_API_KEY`
3. Replace it with your actual API key:
   ```xml
   <meta-data
       android:name="com.google.android.geo.API_KEY"
       android:value="YOUR_ACTUAL_API_KEY_HERE" />
   ```

## Step 3: Configure iOS

1. Open `ios/Runner/AppDelegate.swift` (or create it if it doesn't exist)
2. Add the following code to configure Google Maps:

```swift
import UIKit
import Flutter
import GoogleMaps

@UIApplicationMain
@objc class AppDelegate: FlutterAppDelegate {
  override func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?
  ) -> Bool {
    GMSServices.provideAPIKey("YOUR_ACTUAL_API_KEY_HERE")
    GeneratedPluginRegistrant.register(with: self)
    return super.application(application, didFinishLaunchingWithOptions: launchOptions)
  }
}
```

3. If you're using Objective-C, add to `ios/Runner/AppDelegate.m`:
```objc
#import "AppDelegate.h"
#import "GeneratedPluginRegistrant.h"
#import <GoogleMaps/GoogleMaps.h>

@implementation AppDelegate

- (BOOL)application:(UIApplication *)application
    didFinishLaunchingWithOptions:(NSDictionary *)launchOptions {
  [GMSServices provideAPIKey:@"YOUR_ACTUAL_API_KEY_HERE"];
  [GeneratedPluginRegistrant registerWithRegistry:self];
  return [super application:application didFinishLaunchingWithOptions:launchOptions];
}

@end
```

## Step 4: Restrict API Key (Recommended for Production)

For security, restrict your API key:

1. In Google Cloud Console, go to "APIs & Services" > "Credentials"
2. Click on your API key
3. Under "Application restrictions":
   - For Android: Add your app's package name and SHA-1 certificate fingerprint
   - For iOS: Add your app's bundle identifier
4. Under "API restrictions": Restrict to only the Maps SDK APIs you need

## Step 5: Test the Feature

1. Run `flutter pub get` to install dependencies
2. Run the app on a device or emulator
3. Navigate to an event details page
4. You should see a map preview with a "Get Directions" button
5. Clicking the button should open Google Maps with directions

## Notes

- **Free Geocoding**: The current implementation uses OpenStreetMap's Nominatim service for free geocoding (address to coordinates). This doesn't require an API key but has rate limits.
- **Alternative**: If you want to use Google's Geocoding API instead (more accurate, higher limits), you'll need to enable the Geocoding API and update the `_geocodeAddress()` method in `directions_widget.dart`.
- **Permissions**: Location permissions are already configured in both Android and iOS manifests.

## Troubleshooting

- **Map not showing**: Check that your API key is correctly configured and the Maps SDK APIs are enabled
- **"Location not found"**: The address might not be geocodable. Try a more specific address format
- **Directions not opening**: Ensure Google Maps app is installed on the device, or it will open in browser

