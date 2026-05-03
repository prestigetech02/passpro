# Phase composer require laravel/sanctum1: Installation Commands

## Quick Start Commands

Since PHP and Composer are installed, run these commands in your PowerShell terminal:

### Step 1: Navigate to packages directory
```powershell
cd C:\Users\USER\Desktop\passpro\packages
```

### Step 2: Create Laravel Project
```powershell
composer create-project laravel/laravel backend-laravel
```

**Note:** This will take 2-5 minutes to download and install Laravel.

### Step 3: Navigate into Laravel project
```powershell
cd backend-laravel
```

### Step 4: Install Required Packages
```powershell
# Authentication


# Database & Caching
composer require predis/predis

# Third-party Services
composer require cloudinary/cloudinary-php
composer require kreait/firebase-php
composer require simplesoftwareio/simple-qrcode
composer require flutterwavedev/flutterwave-v3
composer require yabacon/paystack-php
composer require dompdf/dompdf

# Development Tools (Optional but recommended)
composer require --dev barryvdh/laravel-debugbar
```

### Step 5: Generate Application Key
```powershell
php artisan key:generate
```

### Step 6: Publish Sanctum
```powershell
php artisan vendor:publish --provider="Laravel\Sanctum\SanctumServiceProvider"
php artisan migrate
```

### Step 7: Test Installation
```powershell
php artisan serve
```

Then visit: http://localhost:8000

You should see the Laravel welcome page.

---

## Next Steps After Installation

Once Laravel is installed and running, we'll:
1. Configure environment variables
2. Set up directory structure
3. Create route groups
4. Set up service classes
5. Configure CORS and security

Let me know when you've completed these steps!
