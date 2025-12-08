# Passpro Architecture Documentation

## Project Structure

```
passpro/
├── packages/
│   ├── shared/              # Shared TypeScript types, utils, constants
│   ├── backend/             # Node.js/Express API server
│   ├── admin-frontend/      # Next.js admin dashboard
│   ├── mobile-app/          # Flutter app for users
│   └── verifier-app/        # Flutter app for ticket verification
├── .github/workflows/       # CI/CD pipelines
├── docs/                    # Documentation
└── scripts/                 # Build/deployment scripts
```

## Tech Stack

### Backend
- **Runtime**: Node.js 18+
- **Framework**: Express.js
- **Language**: TypeScript
- **Database**: MySQL
- **Real-time**: Socket.io
- **Authentication**: JWT + OAuth (Google, Apple)
- **Payment**: Flutterwave, Paystack
- **Push Notifications**: Firebase Cloud Messaging (FCM)
- **Storage**: Cloudinary
- **Email**: Zepto Mail

### Admin Frontend
- **Framework**: Next.js 14
- **Language**: TypeScript
- **UI**: React + Tailwind CSS
- **State Management**: Zustand + React Query
- **Forms**: React Hook Form + Zod

### Mobile App
- **Framework**: Flutter
- **Language**: Dart
- **State Management**: Riverpod
- **Networking**: Dio
- **Real-time**: Socket.io Client
- **QR Code**: mobile_scanner, qr_flutter
- **Location**: geolocator, google_maps_flutter
- **Payments**: Flutterwave Standard

### Verifier App
- **Framework**: Flutter
- **Language**: Dart
- **State Management**: Riverpod
- **QR Scanner**: mobile_scanner
- **Offline Support**: sqflite, shared_preferences

## Key Features

### Fraud Prevention
- **Dynamic QR Codes**: Auto-refresh every 5 minutes
- **Offline Validation**: Cryptographic signature verification
- **Duplicate Detection**: Prevents ticket reuse
- **Anti-scalping**: Pattern detection for suspicious purchases

### Core Features
- Event management
- Ticket purchasing
- Group tickets
- Event chat rooms
- Events near me (location-based)
- Social graph (follow organizers, friends, recommendations)
- Gamification (points, badges, achievements)
- Ride sharing integration
- Real-time notifications

### Business Model
- Commission per ticket sale
- Premium features subscription
- Featured events (paid promotion)

## Database Schema Overview

### Core Tables
- `users` - User accounts (user, organizer, admin roles)
- `events` - Event listings
- `tickets` - Ticket types for events
- `ticket_purchases` - Purchased tickets
- `ticket_scans` - QR code scan records
- `transactions` - Payment transactions

### Social Features
- `follows` - User/organizer following relationships
- `chat_rooms` - Event chat rooms
- `messages` - Chat messages
- `notifications` - User notifications

### Additional
- `group_tickets` - Group ticket purchases
- `gamification` - Points, badges, achievements
- `featured_events` - Featured event listings
- `ride_shares` - Ride sharing listings

## API Structure

### Authentication
- `POST /api/v1/auth/register` - User registration
- `POST /api/v1/auth/login` - Login
- `POST /api/v1/auth/oauth/google` - Google OAuth
- `POST /api/v1/auth/oauth/apple` - Apple OAuth
- `POST /api/v1/auth/refresh` - Refresh token

### Events
- `GET /api/v1/events` - List events
- `GET /api/v1/events/nearby` - Events near me
- `GET /api/v1/events/:id` - Event details
- `POST /api/v1/events` - Create event (organizer)
- `PUT /api/v1/events/:id` - Update event
- `DELETE /api/v1/events/:id` - Delete event

### Tickets
- `GET /api/v1/tickets/:eventId` - Get tickets for event
- `POST /api/v1/tickets/purchase` - Purchase tickets
- `GET /api/v1/tickets/my-tickets` - User's tickets
- `POST /api/v1/tickets/group` - Create group ticket

### Verification
- `POST /api/v1/verification/scan` - Scan and validate ticket
- `GET /api/v1/verification/history` - Scan history

### Chat
- `GET /api/v1/chat/rooms/:eventId` - Get chat rooms
- `POST /api/v1/chat/messages` - Send message
- `GET /api/v1/chat/messages/:roomId` - Get messages

### Payments
- `POST /api/v1/payments/initialize` - Initialize payment (Flutterwave/Paystack)
- `POST /api/v1/payments/verify` - Verify payment
- `GET /api/v1/payments/providers` - Get available payment providers

### Notifications
- `POST /api/v1/notifications/register-token` - Register FCM token
- `GET /api/v1/notifications` - Get user notifications
- `PUT /api/v1/notifications/:id/read` - Mark notification as read

## Reusable Components

Components that can be shared across:
- Mobile App (Flutter widgets)
- Verifier App (Flutter widgets)
- Admin Frontend (React components)

### Shared Flutter Widgets
- Event cards
- Ticket cards
- QR code display
- User avatars
- Loading indicators
- Error states

### Shared React Components
- Data tables
- Forms
- Charts/graphs
- Modals
- Notifications

## Security

### Authentication
- JWT tokens with refresh mechanism
- OAuth integration (Google, Apple)
- Secure token storage (Flutter Secure Storage)

### Fraud Prevention
- HMAC signatures on QR codes
- Time-based QR code expiry
- Duplicate scan detection
- Rate limiting on API endpoints

### Data Protection
- Input validation
- SQL injection prevention (parameterized queries)
- XSS protection (helmet.js)
- CORS configuration

## Deployment

### Environments
- **Development**: Local development
- **Production**: Production deployment

### CI/CD
- GitHub Actions workflows
- Automated testing
- Automated builds
- Deployment pipelines

## Development Workflow

1. Install dependencies: `npm run install:all`
2. Set up environment variables
3. Set up database
4. Run migrations
5. Start development servers:
   - Backend: `npm run dev:backend`
   - Admin: `npm run dev:admin`
   - Mobile: `flutter run` (from packages/mobile-app)
   - Verifier: `flutter run` (from packages/verifier-app)

