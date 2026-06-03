# Passpro Laravel Backend

Laravel 12 backend API for Passpro event ticketing platform.

## Requirements

- PHP 8.2+
- Composer
- MySQL 8.0+
- Redis (recommended)

## Installation

1. Install dependencies:
```bash
composer install
```

2. Copy environment file:
```bash
cp env.template .env
```

3. Generate application key:
```bash
php artisan key:generate
```

4. Configure `.env` with your database and API credentials

5. Run migrations:
```bash
php artisan migrate
```

6. Install additional packages:
```bash
composer require laravel/sanctum predis/predis cloudinary/cloudinary-php kreait/firebase-php simplesoftwareio/simple-qrcode flutterwavedev/flutterwave-v3 yabacon/paystack-php dompdf/dompdf
```

## Development

Start development server:
```bash
php artisan serve
```

API will be available at: `http://localhost:8000/api/v1/`

## API Endpoints

- `/api/v1/health` - Health check
- `/api/v1/auth` - Authentication
- `/api/v1/events` - Events management
- `/api/v1/bookings` - Ticket bookings
- `/api/v1/payments` - Payment processing
- ... and 28 more route groups

## Deployment

See `DEPLOYMENT_AAPANEL.md` for aaPanel deployment instructions.

## Project Structure

- `app/Http/Controllers/` - API controllers
- `app/Models/` - Eloquent models
- `app/Services/` - Business logic services
- `routes/api.php` - API routes
- `config/` - Configuration files

## Documentation

- `DEPLOYMENT_AAPANEL.md` - Deployment guide for aaPanel
- `docs/LARAVEL_MIGRATION_ASSESSMENT.md` - Migration assessment
