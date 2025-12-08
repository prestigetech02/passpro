# Passpro Setup Guide

## Prerequisites

- Node.js >= 18.0.0
- npm >= 9.0.0
- Flutter SDK >= 3.0.0
- MySQL >= 8.0
- Git

## Initial Setup

### 1. Clone Repository
```bash
git clone <repository-url>
cd passpro
```

### 2. Install Dependencies

#### Root Level
```bash
npm install
```

#### Backend
```bash
cd packages/backend
npm install
```

#### Admin Frontend
```bash
cd packages/admin-frontend
npm install
```

#### Mobile App
```bash
cd packages/mobile-app
flutter pub get
```

#### Verifier App
```bash
cd packages/verifier-app
flutter pub get
```

#### Shared Package
```bash
cd packages/shared
npm install
npm run build
```

### 3. Environment Variables

#### Backend
```bash
cd packages/backend
cp .env.example .env
# Edit .env with your configuration
```

Required variables:
- Database credentials
- JWT secrets
- OAuth credentials
- Flutterwave keys
- Cloudinary credentials
- Zepto Mail API key

#### Admin Frontend
```bash
cd packages/admin-frontend
cp .env.example .env.local
# Edit .env.local
```

#### Mobile App
Create `.env` file or use `--dart-define`:
```bash
flutter run --dart-define=API_BASE_URL=http://localhost:3000
```

#### Verifier App
Similar to mobile app

### 4. Database Setup

```bash
# Create database
mysql -u root -p
CREATE DATABASE passpro_db;

# Run migrations (when available)
cd packages/backend
npm run migrate
```

### 5. Start Development Servers

#### Backend
```bash
cd packages/backend
npm run dev
```

#### Admin Frontend
```bash
cd packages/admin-frontend
npm run dev
```

#### Mobile App
```bash
cd packages/mobile-app
flutter run
```

#### Verifier App
```bash
cd packages/verifier-app
flutter run
```

## Development Commands

### Root Level
- `npm run install:all` - Install all dependencies
- `npm run dev:backend` - Start backend server
- `npm run dev:admin` - Start admin frontend

### Backend
- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm test` - Run tests
- `npm run lint` - Run linter
- `npm run migrate` - Run database migrations

### Admin Frontend
- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run start` - Start production server
- `npm run lint` - Run linter
- `npm run type-check` - Type check

### Mobile App
- `flutter pub get` - Install dependencies
- `flutter run` - Run app
- `flutter analyze` - Analyze code
- `flutter test` - Run tests
- `flutter build apk` - Build Android APK
- `flutter build ios` - Build iOS app

### Verifier App
- Same commands as mobile app

## Troubleshooting

### Node Modules Issues
```bash
# Clear and reinstall
rm -rf node_modules package-lock.json
npm install
```

### Flutter Issues
```bash
# Clean and rebuild
flutter clean
flutter pub get
flutter run
```

### Database Connection Issues
- Verify MySQL is running
- Check database credentials in `.env`
- Ensure database exists

### Port Conflicts
- Backend: Change `PORT` in `.env`
- Admin: Change port in `package.json` scripts
- Mobile/Verifier: Use different devices/emulators

## Next Steps

1. Set up authentication endpoints
2. Create database models
3. Implement API routes
4. Build UI screens
5. Set up real-time features
6. Integrate payment gateway
7. Implement fraud prevention
8. Add gamification features

