# Passpro - Event Ticketing Platform

A full-stack event ticketing platform built with Laravel, Flutter, and Next.js.

## 🏗️ Project Structure

This is a monorepo containing:

- **backend-laravel/** - Laravel API server
- **admin-frontend/** - Next.js admin dashboard
- **landing-page/** - Vite/React marketing site and web organizer dashboard
- **mobile-app/** - Flutter mobile app for users and organizers
- **verifier-app/** - Flutter mobile app for ticket verification

## 🚀 Getting Started

### Prerequisites

- Node.js >= 18.0.0
- npm >= 9.0.0
- PHP >= 8.2 and Composer
- Flutter SDK >= 3.0.0
- MySQL >= 8.0
- Git

### Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd passpro
```

2. Install all dependencies:
```bash
npm run install:all
npm run install:backend
```

3. Set up environment variables:
   - Copy `packages/backend-laravel/env.template` to `packages/backend-laravel/.env` and configure it
   - See individual package READMEs for specific configuration

4. Set up the database:
   - Create MySQL database
   - Run migrations: `cd packages/backend-laravel && php artisan migrate`

### Deployment

Before staging or production deploy, see:

- [DEPLOY_ENV_MATRIX.md](./DEPLOY_ENV_MATRIX.md) — all environment variables per package
- [STAGING_SETUP.md](./STAGING_SETUP.md) — staging stack setup guide
- [WEBHOOK_TESTING.md](./WEBHOOK_TESTING.md) — payment webhook verification
- `scripts/verify-p0-deployment.ps1` — automated smoke tests

### Development

Run all services in development mode:

```bash
# Backend API (Laravel, port 8000)
npm run dev:backend

# Admin Frontend
npm run dev:admin

# Mobile App (from packages/mobile-app)
flutter run

# Verifier App (from packages/verifier-app)
flutter run
```

## 📦 Packages

### Backend (Laravel)
Laravel API with Sanctum auth, MySQL, FCM, Paystack/Flutterwave, and Cloudinary.

### Admin Frontend
Next.js admin dashboard for managing events, users, and platform settings.

### Landing Page
Public marketing site and web dashboard for organizers.

### Mobile App
Flutter app for event attendees and organizers — browse events, purchase tickets, manage events, wallet, and chat.

### Verifier App
Flutter app for event organizers/staff — verify tickets with dynamic QR codes and offline validation.

## 🔐 Features

- Core ticketing system
- Fraud prevention (Dynamic QR codes, Offline validation)
- Group tickets
- Event chat rooms
- Events near me
- Social graph (following organizers, recommendations, friends)
- Ride sharing integration
- Gamification
- Real-time notifications (FCM)
- Multi-payment (Flutterwave & Paystack)
- Premium features
- Commission-based business model

## 🛠️ Tech Stack

- **Backend**: Laravel, PHP, MySQL, Sanctum
- **Admin**: Next.js, React, TypeScript
- **Landing**: Vite, React, TypeScript
- **Mobile**: Flutter, Dart, Riverpod
- **Database**: MySQL
- **Authentication**: Sanctum, OAuth
- **Payment**: Flutterwave, Paystack
- **Push Notifications**: Firebase Cloud Messaging (FCM)
- **Storage**: Cloudinary
- **Email**: Zepto Mail
- **CI/CD**: GitHub Actions

## 📝 License

ISC
