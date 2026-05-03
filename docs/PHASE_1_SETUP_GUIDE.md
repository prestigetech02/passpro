# Phase 1: Laravel Migration Setup Guide

## ⚠️ Prerequisites Required

Before starting Phase 1, you need to install:

### 1. PHP 8.2 or Higher
- **Windows**: Download from [windows.php.net](https://windows.php.net/download/) or use [XAMPP](https://www.apachefriends.org/)
- **macOS**: `brew install php@8.2` or use [Laravel Herd](https://herd.laravel.com/)
- **Linux**: `sudo apt install php8.2` (Ubuntu/Debian)

**Verify installation:**
```bash
php --version
# Should show PHP 8.2.x or higher
```

### 2. Composer (PHP Dependency Manager)
- Download from [getcomposer.org](https://getcomposer.org/download/)
- **Windows**: Download `Composer-Setup.exe`
- **macOS/Linux**: `curl -sS https://getcomposer.org/installer | php`

**Verify installation:**
```bash
composer --version
```

### 3. MySQL 8.0+ (Already Installed ✅)
- You already have this from the Node.js backend
- Database: `passpro_db`

### 4. Redis (Recommended)
- **Windows**: Use WSL or [Memurai](https://www.memurai.com/)
- **macOS**: `brew install redis`
- **Linux**: `sudo apt install redis-server`

**Verify installation:**
```bash
redis-server --version
```

---

## Phase 1 Implementation Steps

Once prerequisites are installed, follow these steps:

### Step 1: Create Laravel Project

```bash
cd packages
composer create-project laravel/laravel backend-laravel
cd backend-laravel
```

### Step 2: Install Required Packages

```bash
# Authentication
composer require laravel/sanctum

# Database & Caching
composer require predis/predis  # or use phpredis extension

# Third-party Services
composer require cloudinary/cloudinary-php
composer require kreait/firebase-php
composer require simplesoftwareio/simple-qrcode
composer require flutterwavedev/flutterwave-v3
composer require yabacon/paystack-php
composer require dompdf/dompdf

# Development Tools (Optional)
composer require --dev barryvdh/laravel-debugbar
composer require --dev laravel/telescope
```

### Step 3: Configure Environment Variables

Copy `.env.example` to `.env` and configure:

```env
APP_NAME=Passpro
APP_ENV=local
APP_KEY=
APP_DEBUG=true
APP_URL=http://localhost:8000

LOG_CHANNEL=stack
LOG_DEPRECATIONS_CHANNEL=null
LOG_LEVEL=debug

DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=passpro_db
DB_USERNAME=root
DB_PASSWORD=

BROADCAST_DRIVER=log
CACHE_DRIVER=redis
FILESYSTEM_DISK=local
QUEUE_CONNECTION=redis
SESSION_DRIVER=redis
SESSION_LIFETIME=120

REDIS_HOST=127.0.0.1
REDIS_PASSWORD=null
REDIS_PORT=6379

# JWT (for API compatibility - if needed)
JWT_SECRET=
JWT_EXPIRES_IN=7d
JWT_REFRESH_SECRET=
JWT_REFRESH_EXPIRES_IN=30d

# OAuth
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
APPLE_CLIENT_ID=
APPLE_CLIENT_SECRET=

# Flutterwave
FLW_PUBLIC_KEY=
FLW_SECRET_KEY=
FLW_ENCRYPTION_KEY=

# Paystack
PAYSTACK_PUBLIC_KEY=
PAYSTACK_SECRET_KEY=

# Firebase (FCM)
FCM_SERVICE_ACCOUNT_PATH=storage/app/firebase-credentials.json

# Cloudinary
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=

# Email (SMTP)
MAIL_MAILER=smtp
MAIL_HOST=smtp.gmail.com
MAIL_PORT=587
MAIL_USERNAME=
MAIL_PASSWORD=
MAIL_ENCRYPTION=tls
MAIL_FROM_ADDRESS=
MAIL_FROM_NAME="Passpro"

# QR Code Settings
QR_CODE_EXPIRY_MINUTES=5
QR_CODE_REFRESH_INTERVAL=300000

# Business Settings
COMMISSION_RATE=0.05
FEATURED_EVENT_PRICE=50000

# Google Maps
GOOGLE_MAPS_API_KEY=

# Ride Sharing (if used)
UBER_API_KEY=
BOLT_API_KEY=

# SMS (SmartSMS)
SMARTSMS_TOKEN=
SMARTSMS_SENDER_ID=
SMARTSMS_BASE_URL=https://app.smartsmssolutions.com/io/api/client/v1
SMARTSMS_SMS_API_URL=https://api.smartsmssolutions.com/sms/api.php

# Payscribe
PAYSCRIBE_LIVE_SECRET_KEY=
PAYSCRIBE_TEST_SECRET_KEY=
PAYSCRIBE_BASE_URL=

# Wallet Settings
MIN_WITHDRAWAL_AMOUNT=1000
WITHDRAWAL_FEE_PERCENTAGE=2

# Frontend URLs
ADMIN_FRONTEND_URL=http://localhost:3001
MOBILE_APP_URL=http://localhost:3002
```

Generate application key:
```bash
php artisan key:generate
```

### Step 4: Publish Sanctum

```bash
php artisan vendor:publish --provider="Laravel\Sanctum\SanctumServiceProvider"
php artisan migrate
```

### Step 5: Create Directory Structure

```bash
mkdir -p app/Services
mkdir -p app/Http/Requests
mkdir -p app/Broadcasting
mkdir -p app/Jobs
mkdir -p app/Events
mkdir -p app/Listeners
mkdir -p config/custom
```

### Step 6: Test Installation

```bash
php artisan serve
# Visit http://localhost:8000 - should see Laravel welcome page
```

---

## Next Steps After Prerequisites Are Installed

Once PHP and Composer are installed, you can:

1. Run the commands above to create the Laravel project
2. Set up the directory structure
3. Configure environment variables
4. Install all required packages
5. Begin migrating code from Node.js to Laravel

---

## Current Status

❌ **Blocked**: PHP and Composer are not installed on this system  
✅ **Ready**: All documentation and planning is complete  
⏳ **Waiting**: Install prerequisites to begin implementation
