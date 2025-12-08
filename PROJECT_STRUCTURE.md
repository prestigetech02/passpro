# Passpro Project Structure

## Complete Folder Structure

```
passpro/
├── .github/
│   └── workflows/
│       ├── backend.yml          # Backend CI/CD
│       ├── admin.yml            # Admin frontend CI/CD
│       └── mobile.yml           # Mobile apps CI/CD
│
├── docs/
│   ├── ARCHITECTURE.md          # Architecture documentation
│   └── SETUP.md                 # Setup guide
│
├── packages/
│   ├── shared/                  # Shared TypeScript package
│   │   ├── src/
│   │   │   ├── types/           # Shared types/interfaces
│   │   │   ├── utils/           # Shared utilities
│   │   │   ├── constants/       # Shared constants
│   │   │   ├── components/      # Shared components (placeholder)
│   │   │   └── index.ts
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   └── README.md
│   │
│   ├── backend/                 # Node.js/Express API
│   │   ├── src/
│   │   │   ├── config/          # Configuration files
│   │   │   │   ├── database.ts  # MySQL connection
│   │   │   │   └── index.ts     # App config
│   │   │   ├── controllers/     # Route controllers (to be created)
│   │   │   ├── services/        # Business logic
│   │   │   │   ├── qrCodeService.ts
│   │   │   │   └── fraudPreventionService.ts
│   │   │   ├── models/          # Database models (to be created)
│   │   │   ├── middleware/      # Express middleware
│   │   │   │   └── auth.ts      # Authentication middleware
│   │   │   ├── routes/          # API routes (to be created)
│   │   │   ├── utils/           # Utilities (to be created)
│   │   │   ├── socket/          # Socket.io handlers (to be created)
│   │   │   └── server.ts        # Entry point
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   ├── .env.example
│   │   └── README.md
│   │
│   ├── admin-frontend/          # Next.js admin dashboard
│   │   ├── src/
│   │   │   ├── app/             # Next.js app router
│   │   │   │   ├── layout.tsx
│   │   │   │   └── page.tsx
│   │   │   ├── components/      # React components (to be created)
│   │   │   ├── features/        # Feature modules (to be created)
│   │   │   ├── hooks/           # Custom hooks
│   │   │   │   └── useSocket.ts
│   │   │   ├── lib/             # Utilities
│   │   │   │   └── api.ts       # API client
│   │   │   └── styles/
│   │   │       └── globals.css
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   ├── next.config.js
│   │   ├── tailwind.config.js
│   │   ├── postcss.config.js
│   │   ├── .env.example
│   │   └── README.md
│   │
│   ├── mobile-app/              # Flutter user app
│   │   ├── lib/
│   │   │   ├── core/
│   │   │   │   ├── constants/
│   │   │   │   │   └── app_constants.dart
│   │   │   │   ├── network/
│   │   │   │   │   └── api_client.dart
│   │   │   │   └── services/
│   │   │   │       ├── qr_code_service.dart
│   │   │   │       └── socket_service.dart
│   │   │   ├── features/        # Feature modules (to be created)
│   │   │   │   └── features.dart
│   │   │   ├── shared/
│   │   │   │   ├── widgets/     # Shared widgets (to be created)
│   │   │   │   │   └── widgets.dart
│   │   │   │   └── utils/       # Shared utilities (to be created)
│   │   │   │       └── utils.dart
│   │   │   └── main.dart
│   │   ├── pubspec.yaml
│   │   ├── analysis_options.yaml
│   │   └── README.md
│   │
│   └── verifier-app/           # Flutter verification app
│       ├── lib/
│       │   ├── core/
│       │   │   ├── constants/
│       │   │   │   └── app_constants.dart
│       │   │   ├── network/
│       │   │   │   └── api_client.dart
│       │   │   └── services/
│       │   │       ├── qr_validator_service.dart
│       │   │       └── offline_storage_service.dart
│       │   ├── features/        # Feature modules (to be created)
│       │   │   └── features.dart
│       │   ├── shared/
│       │   │   └── widgets/     # Shared widgets (to be created)
│       │   │       └── widgets.dart
│       │   └── main.dart
│       ├── pubspec.yaml
│       ├── analysis_options.yaml
│       └── README.md
│
├── scripts/
│   └── setup.sh                 # Setup script
│
├── .gitignore
├── package.json                 # Root workspace config
├── README.md                    # Main README
└── PROJECT_STRUCTURE.md         # This file
```

## Key Features Implemented

### ✅ Setup Complete
- Monorepo structure with npm workspaces
- Backend API server (Node.js/Express/TypeScript)
- Admin frontend (Next.js/React/TypeScript)
- Mobile app (Flutter/Dart with Riverpod)
- Verifier app (Flutter/Dart)
- Shared package (TypeScript types, utils, constants)
- CI/CD workflows (GitHub Actions)
- Environment variable templates
- Documentation

### ✅ Core Services
- QR Code Service (dynamic QR with auto-refresh)
- Fraud Prevention Service (offline validation, duplicate detection)
- Authentication Middleware (JWT)
- Database Configuration (MySQL)
- Socket.io Setup (real-time)

### 🔨 To Be Implemented
- API Routes (controllers, routes)
- Database Models & Migrations
- UI Screens (mobile, verifier, admin)
- Reusable Components
- Payment Integration (Flutterwave)
- OAuth Integration
- Real-time Features (Socket.io handlers)
- Gamification System
- Ride Sharing Integration
- Push Notifications

## Next Steps

1. **Database Setup**
   - Create database schema
   - Set up migrations
   - Seed initial data

2. **API Development**
   - Authentication routes
   - Event management routes
   - Ticket routes
   - Payment routes
   - Verification routes
   - Chat routes

3. **Mobile App Development**
   - Authentication screens
   - Event browsing
   - Ticket purchase flow
   - QR code display with auto-refresh
   - Chat rooms
   - Profile & settings

4. **Verifier App Development**
   - QR scanner screen
   - Validation logic
   - Offline sync
   - Scan history

5. **Admin Frontend Development**
   - Dashboard
   - Event management
   - User management
   - Analytics
   - Revenue tracking

6. **Shared Components**
   - Flutter widgets (event cards, ticket cards, etc.)
   - React components (tables, forms, charts)

## Development Commands

```bash
# Install all dependencies
npm run install:all

# Backend
cd packages/backend
npm run dev

# Admin Frontend
cd packages/admin-frontend
npm run dev

# Mobile App
cd packages/mobile-app
flutter run

# Verifier App
cd packages/verifier-app
flutter run
```

