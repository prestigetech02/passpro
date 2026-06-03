# Passpro Mobile App

Flutter mobile application for event attendees.

## Setup

1. Install Flutter dependencies:
```bash
flutter pub get
```

2. Run the app based on your target:

### Running on Emulator/Simulator (Default)
```bash
flutter run
```
- **Android Emulator**: Automatically uses `http://10.0.2.2:8000`
- **iOS Simulator**: Automatically uses `http://localhost:8000`
- No configuration needed!

### Running on Physical Device (Debug Mode)
First, find your computer's IP address:
- **Windows**: Run `ipconfig` in Command Prompt, look for "IPv4 Address"
- **Mac/Linux**: Run `ifconfig` or `ip addr`, look for your network interface IP

Then run with environment variables:
```bash
flutter run --dart-define=USE_PHYSICAL_DEVICE=true --dart-define=PHYSICAL_DEVICE_IP=192.168.1.100
```

Replace `192.168.1.100` with your actual IP address.

**Optional**: If your backend runs on a different port:
```bash
flutter run --dart-define=USE_PHYSICAL_DEVICE=true --dart-define=PHYSICAL_DEVICE_IP=192.168.1.100 --dart-define=LOCAL_BACKEND_PORT=8000
```

### Building Release APK
```bash
flutter build apk --release
```
- **Automatically uses**: `https://ticket.a-shopper.com`
- No local network required
- Works on any device, anywhere

**Important:** For Google Sign-In and FCM to work in release builds, you need to configure release signing and add SHA fingerprints to Firebase. See **[RELEASE_BUILD_SETUP.md](./RELEASE_BUILD_SETUP.md)** for complete step-by-step instructions.

**Note**: Make sure your phone and computer are on the same Wi-Fi network when testing on physical device.

## Features

- Browse events
- Purchase tickets
- Dynamic QR codes with auto-refresh
- Event chat rooms
- Events near me
- Social features (follow organizers, friends)
- Gamification (points, badges)
- Ride sharing integration
- Push notifications
- Offline ticket validation

## Project Structure

```
lib/
├── core/              # Core functionality (network, services, constants)
├── features/          # Feature modules
├── shared/            # Shared widgets and utilities
└── main.dart
```

