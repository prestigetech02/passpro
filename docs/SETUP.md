# Passpro Setup Guide

## Prerequisites

- Node.js >= 18.0.0
- npm >= 9.0.0
- PHP >= 8.2 and Composer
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

#### Backend (Laravel)
```bash
cd packages/backend-laravel
composer install
```

#### Admin Frontend
```bash
cd packages/admin-frontend
npm install
```

#### Landing Page
```bash
cd packages/landing-page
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

Or install everything from the root:
```bash
npm run install:all
npm run install:backend
```

### 3. Environment Variables

#### Backend (Laravel)
```bash
cd packages/backend-laravel
cp env.template .env
php artisan key:generate
# Edit .env with your configuration
```

Required variables include database credentials, payment gateway keys, Cloudinary, Firebase, and mail settings. See `packages/backend-laravel/README.md`.

#### Admin Frontend
Set `NEXT_PUBLIC_API_URL=http://localhost:8000/api/v1` in `.env.local` for local development.

#### Mobile App
Uses `lib/core/constants/app_constants.dart` by default. For a physical device:
```bash
flutter run --dart-define=USE_PHYSICAL_DEVICE=true --dart-define=PHYSICAL_DEVICE_IP=192.168.1.100
```

#### Verifier App
Points to `http://localhost:8000` in debug mode (iOS) or `http://10.0.2.2:8000` (Android emulator).

### 4. Database Setup

```bash
# Create database
mysql -u root -p
CREATE DATABASE passpro_db;

# Run migrations
cd packages/backend-laravel
php artisan migrate
```

### 5. Start Development Servers

#### Backend
```bash
npm run dev:backend
# API available at http://localhost:8000/api/v1
```

#### Admin Frontend
```bash
npm run dev:admin
```

#### Landing Page
```bash
cd packages/landing-page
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
- `npm run install:all` - Install JS and Flutter dependencies
- `npm run install:backend` - Install Laravel Composer dependencies
- `npm run dev:backend` - Start Laravel API server
- `npm run dev:admin` - Start admin frontend

### Backend (Laravel)
- `php artisan serve` - Start development server
- `php artisan migrate` - Run database migrations
- `php artisan test` - Run tests

### Admin Frontend
- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run lint` - Run linter
