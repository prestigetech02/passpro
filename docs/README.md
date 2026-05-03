# Passpro - Event Ticketing Platform

A full-stack event ticketing platform built with Node.js, Flutter, and Next.js.

## 🏗️ Project Structure

This is a monorepo containing:

- **backend/** - Node.js/Express API server
- **admin-frontend/** - Next.js admin dashboard
- **mobile-app/** - Flutter mobile app for users
- **verifier-app/** - Flutter mobile app for ticket verification
- **shared/** - Shared types, utilities, and reusable components

## 🚀 Getting Started

### Prerequisites

- Node.js >= 18.0.0
- npm >= 9.0.0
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
```

3. Set up environment variables:
   - Copy `.env.example` files in each package and configure them
   - See individual package READMEs for specific configuration

4. Set up the database:
   - Create MySQL database
   - Run migrations (instructions in backend README)

### Development

Run all services in development mode:

```bash
# Backend API
npm run dev:backend

# Admin Frontend
npm run dev:admin

# Mobile App (from packages/mobile-app)
flutter run

# Verifier App (from packages/verifier-app)
flutter run
```

## 📦 Packages

### Backend
Node.js/Express API with TypeScript, MySQL, Socket.io for real-time features.

### Admin Frontend
Next.js admin dashboard for managing events, users, and platform settings.

### Mobile App
Flutter app for event attendees - browse events, purchase tickets, join chat rooms.

### Verifier App
Flutter app for event organizers/staff - verify tickets with dynamic QR codes and offline validation.

### Shared
Shared TypeScript types, utilities, and reusable components.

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

- **Backend**: Node.js, Express, TypeScript, MySQL, Socket.io
- **Admin**: Next.js, React, TypeScript
- **Mobile**: Flutter, Dart, Riverpod
- **Database**: MySQL
- **Authentication**: JWT, OAuth
- **Payment**: Flutterwave, Paystack
- **Push Notifications**: Firebase Cloud Messaging (FCM)
- **Storage**: Cloudinary
- **Email**: Zepto Mail
- **CI/CD**: GitHub Actions

## 📝 License

ISC

