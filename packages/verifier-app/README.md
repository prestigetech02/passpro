# Passpro Verifier App

Flutter mobile application for ticket verification by event staff.

## Setup

1. Install Flutter dependencies:
```bash
flutter pub get
```

2. Set up environment variables:
   - API_BASE_URL=http://localhost:3000

3. Run the app:
```bash
flutter run
```

## Features

- QR code scanning
- Offline ticket validation
- Online fraud checks
- Scan history
- Offline scan sync
- Dynamic QR code support

## Project Structure

```
lib/
├── core/              # Core functionality (network, services, constants)
├── features/          # Feature modules
├── shared/            # Shared widgets and utilities
└── main.dart
```

## Offline Validation

The app supports offline validation of QR codes using cryptographic signatures. Scans performed offline are stored locally and synced when connectivity is restored.

