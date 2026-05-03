# Mobile App - Laravel Backend Migration

## ✅ Changes Made

### 1. API Base URL Configuration
**File:** `lib/core/constants/app_constants.dart`

- Updated default port from `5000` to `8000` (Laravel's default port)
- Updated comments to reflect Laravel backend
- API path remains `/api/v1` (compatible with Laravel)

### 2. Authentication Token Handling
**File:** `lib/core/providers/auth_provider.dart`

- Updated login method to handle Laravel's response format:
  - Laravel returns `data.token` instead of `data.accessToken`
  - Added backward compatibility to support both formats
  - Laravel Sanctum doesn't use refresh tokens (handled gracefully)

- Updated register method:
  - Supports Laravel's `token` format
  - Handles case where tokens aren't returned (email verification required)

## 🔧 Configuration

### Development (Emulator/Simulator)
- **Android Emulator:** `http://10.0.2.2:8000/api/v1`
- **iOS Simulator:** `http://localhost:8000/api/v1`

### Physical Device
Run with:
```bash
flutter run --dart-define=USE_PHYSICAL_DEVICE=true --dart-define=PHYSICAL_DEVICE_IP=YOUR_IP --dart-define=LOCAL_BACKEND_PORT=8000
```

### Production
- Production URL: `https://api.passproafrica.com.ng/api/v1`
- Update when Laravel backend is deployed to production

## 📱 Testing

### 1. Start Laravel Backend
```bash
cd packages/backend-laravel
php artisan serve
```

### 2. Run Mobile App
```bash
cd packages/mobile-app
flutter run
```

### 3. Test Authentication
- Register a new user
- Verify email with OTP
- Login with credentials
- Verify token is stored correctly

## 🔄 Response Format Differences

### Node.js Backend (Old)
```json
{
  "success": true,
  "data": {
    "accessToken": "token...",
    "refreshToken": "refresh...",
    "user": {...}
  }
}
```

### Laravel Backend (New)
```json
{
  "success": true,
  "data": {
    "token": "token...",
    "user": {...}
  }
}
```

**Note:** The mobile app now supports both formats for backward compatibility.

## ✅ Compatibility

- ✅ Bearer token authentication (already compatible)
- ✅ API endpoint structure (`/api/v1/*`)
- ✅ Response format (`success`, `data`, `message`)
- ✅ Error handling

## 🚀 Next Steps

1. Test all authentication flows
2. Test event listing and creation
3. Test booking flow
4. Test payment processing
5. Test all other features
6. Update production URL when deploying Laravel backend

## 📝 Notes

- Token format is now compatible with Laravel Sanctum
- Refresh tokens are optional (Laravel doesn't use them by default)
- All API endpoints should work without changes (same structure)
- Error responses follow the same format
