# Passpro Backend

Node.js/Express API server for Passpro event ticketing platform.

## Setup

1. Install dependencies:
```bash
npm install
```

2. Set up environment variables:
```bash
cp .env.example .env
# Edit .env with your configuration
```

3. Set up MySQL database:
```bash
# Create database
mysql -u root -p
CREATE DATABASE passpro_db;

# Run migrations (when available)
npm run migrate
```

4. Start development server:
```bash
npm run dev
```

## API Structure

- `/api/v1/auth` - Authentication routes
- `/api/v1/events` - Event management
- `/api/v1/tickets` - Ticket operations
- `/api/v1/chat` - Chat room functionality
- `/api/v1/payments` - Payment processing (Flutterwave)
- `/api/v1/verification` - Ticket verification
- `/api/v1/gamification` - Points, badges, achievements
- `/api/v1/rides` - Ride sharing integration

## Features

- JWT authentication with OAuth
- Dynamic QR code generation with auto-refresh
- Offline QR code validation
- Fraud prevention (duplicate detection, anti-scalping)
- Real-time features with Socket.io
- Payment integration (Flutterwave & Paystack)
- Push notifications (Firebase Cloud Messaging)
- File upload (Cloudinary)
- Email notifications (Nodemailer)

