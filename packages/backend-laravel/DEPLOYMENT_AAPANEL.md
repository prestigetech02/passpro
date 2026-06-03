# Deploying Laravel Backend to aaPanel

## Prerequisites

- aaPanel installed on your server
- PHP 8.2+ installed via aaPanel
- Composer installed
- MySQL database created
- Domain/subdomain configured

## Step 1: Install Required PHP Extensions

In aaPanel:
1. Go to **App Store** → **PHP** → Select your PHP version (8.2+)
2. Click **Settings** → **Install Extension**
3. Install these extensions:
   - `zip` (required for Composer)
   - `pdo_mysql`
   - `mbstring`
   - `openssl`
   - `tokenizer`
   - `xml`
   - `ctype`
   - `json`
   - `bcmath`
   - `fileinfo`
   - `gd` (optional, for image processing)

## Step 2: Install Composer

If Composer is not installed:

```bash
# SSH into your server
cd /www/wwwroot
curl -sS https://getcomposer.org/installer | php
mv composer.phar /usr/local/bin/composer
chmod +x /usr/local/bin/composer
```

## Step 3: Upload Project Files

### Option A: Git Clone (Recommended)

```bash
cd /www/wwwroot
git clone your-repo-url passpro
cd passpro/packages/backend-laravel
```

> **Note:** `backend-laravel` is part of the main PassPro monorepo. A plain `git clone` includes all Laravel source files — no submodule init required.

### Option B: Upload via aaPanel File Manager

1. Upload project to `/www/wwwroot/backend-laravel`
2. Extract if needed
3. Navigate to `packages/backend-laravel` directory

## Step 4: Install Dependencies

```bash
cd /www/wwwroot/backend-laravel/packages/backend-laravel

# Install Composer dependencies
composer install --optimize-autoloader --no-dev

# Or if you need dev dependencies
composer install --optimize-autoloader
```

## Step 5: Configure Environment

```bash
# Copy .env template
cp env.template .env

# Generate application key
php artisan key:generate

# Edit .env file with your production values
nano .env
```

**Update these in .env:**
- `APP_ENV=production`
- `APP_DEBUG=false`
- `APP_URL=https://your-domain.com`
- Database credentials
- All API keys (Flutterwave, Paystack, etc.)
- Firebase credentials path
- Email SMTP settings

## Step 6: Set Permissions

```bash
# Set ownership (replace www with your web server user)
chown -R www:www /www/wwwroot/backend-laravel

# Set directory permissions
find /www/wwwroot/backend-laravel -type d -exec chmod 755 {} \;

# Set file permissions
find /www/wwwroot/backend-laravel -type f -exec chmod 644 {} \;

# Storage and cache need write permissions
chmod -R 775 storage bootstrap/cache
chown -R www:www storage bootstrap/cache
```

## Step 7: Create Website in aaPanel

1. Go to **Website** → **Add Site**
2. Enter your domain/subdomain
3. Select **PHP version** (8.2+)
4. Select **Create Database** (or use existing)
5. Click **Submit**

## Step 8: Configure Website

1. Go to **Website** → Click **Settings** on your site
2. **Website Directory**: Set to `/www/wwwroot/backend-laravel/packages/backend-laravel/public`
3. **Run Directory**: Set to `/www/wwwroot/backend-laravel/packages/backend-laravel/public`
4. **PHP Version**: Select 8.2+
5. Click **Save**

## Step 9: Configure Nginx (if needed)

Edit the site's Nginx configuration:

```nginx
location / {
    try_files $uri $uri/ /index.php?$query_string;
}

location ~ \.php$ {
    fastcgi_pass unix:/tmp/php-cgi-82.sock;  # Adjust PHP version
    fastcgi_index index.php;
    fastcgi_param SCRIPT_FILENAME $document_root$fastcgi_script_name;
    include fastcgi_params;
}
```

## Step 10: Run Migrations

```bash
cd /www/wwwroot/backend-laravel/packages/backend-laravel
php artisan migrate --force
```

## Step 11: Optimize Laravel

```bash
# Cache configuration
php artisan config:cache

# Cache routes
php artisan route:cache

# Cache views
php artisan view:cache

# Optimize autoloader
composer dump-autoload --optimize
```

## Step 12: Set Up Queue Workers (if using queues)

In aaPanel:
1. Go to **Supervisor** (install if not available)
2. Add Program:
   - **Name**: `laravel-worker`
   - **Run User**: `www`
   - **Run Directory**: `/www/wwwroot/backend-laravel/packages/backend-laravel`
   - **Start Command**: `php artisan queue:work --sleep=3 --tries=3`
   - **Auto Start**: Yes
   - **Auto Restart**: Yes

## Step 13: Set Up Cron Job

In aaPanel:
1. Go to **Cron**
2. Add Cron:
   - **Name**: `Laravel Scheduler`
   - **Type**: Shell Script
   - **Period**: `N Minutes` → `1`
   - **Script**: 
   ```bash
   cd /www/wwwroot/backend-laravel/packages/backend-laravel && php artisan schedule:run >> /dev/null 2>&1
   ```

## Step 14: Set Up SSL Certificate

In aaPanel:
1. Go to **Website** → **Settings** → **SSL**
2. Select **Let's Encrypt** (free SSL)
3. Click **Apply**

## Step 15: Test Deployment

1. Visit: `https://your-domain.com/api/health`
2. Should return: `{"status":"ok","timestamp":"..."}`

## Troubleshooting

### 500 Error
- Check file permissions
- Check `.env` file exists and is configured
- Check `storage/logs/laravel.log` for errors
- Ensure `APP_DEBUG=false` in production

### Permission Denied
```bash
chown -R www:www /www/wwwroot/backend-laravel
chmod -R 775 storage bootstrap/cache
```

### Composer Not Found
```bash
# Add to PATH in ~/.bashrc
export PATH="$PATH:/usr/local/bin"
```

### Database Connection Error
- Verify database credentials in `.env`
- Ensure database user has proper permissions
- Check if MySQL is running

## Performance Optimization

### Enable OPcache
In aaPanel PHP settings, enable OPcache extension.

### Use Redis for Caching
1. Install Redis in aaPanel
2. Update `.env`:
   ```
   CACHE_DRIVER=redis
   SESSION_DRIVER=redis
   QUEUE_CONNECTION=redis
   ```

### Use Laravel Octane (Optional)
For better performance:
```bash
composer require laravel/octane
php artisan octane:install
php artisan octane:start --server=swoole
```

## Security Checklist

- [ ] `APP_DEBUG=false` in production
- [ ] Strong `APP_KEY` generated
- [ ] Database credentials secure
- [ ] API keys not exposed
- [ ] File permissions set correctly
- [ ] SSL certificate installed
- [ ] Firewall configured
- [ ] Regular backups enabled

## Backup Strategy

In aaPanel:
1. Set up **Scheduled Tasks** for database backups
2. Backup `/www/wwwroot/backend-laravel` directory
3. Backup `.env` file separately (contains secrets)

## Deployment is Easy! ✅

aaPanel makes Laravel deployment straightforward:
- ✅ One-click PHP extension installation
- ✅ Easy website creation
- ✅ Built-in SSL management
- ✅ Supervisor for queue workers
- ✅ Cron job management
- ✅ File manager for easy access

The main steps are:
1. Install PHP extensions
2. Upload code
3. Run `composer install`
4. Configure `.env`
5. Set permissions
6. Point website to `public` directory
7. Run migrations
8. Optimize Laravel

That's it! 🚀
