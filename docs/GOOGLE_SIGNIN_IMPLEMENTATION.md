# Google Sign-In Implementation Guide

## Overview
This guide explains how to implement Google Sign-In for the Passpro app.

## Step 1: Install Backend Dependencies

```bash
cd packages/backend
npm install google-auth-library
```

## Step 2: Backend Implementation

### 2.1 Add Google OAuth Endpoint

Add to `packages/backend/src/controllers/authController.ts`:

```typescript
import { OAuth2Client } from 'google-auth-library';

/**
 * Login/Sign up with Google
 * @route   POST /api/v1/auth/google
 * @access  Public
 */
export const googleAuth = async (req: Request, res: Response) => {
  try {
    const { idToken, device_id, device_name, device_type, fcm_token } = req.body;

    if (!idToken) {
      return res.status(400).json({
        success: false,
        message: 'Google ID token is required',
      });
    }

    // Verify Google token
    const client = new OAuth2Client(config.oauth.google.clientId);
    let ticket;
    try {
      ticket = await client.verifyIdToken({
        idToken,
        audience: config.oauth.google.clientId,
      });
    } catch (error) {
      return res.status(401).json({
        success: false,
        message: 'Invalid Google token',
      });
    }

    const payload = ticket.getPayload();
    if (!payload) {
      return res.status(401).json({
        success: false,
        message: 'Invalid Google token payload',
      });
    }

    const { email, name, picture, sub: googleId } = payload;

    if (!email) {
      return res.status(400).json({
        success: false,
        message: 'Email not provided by Google',
      });
    }

    // Check if user exists
    let user = await UserModel.findByEmail(email);

    if (!user) {
      // Create new user
      const userData: CreateUserData = {
        email,
        password: crypto.randomBytes(32).toString('hex'), // Random password for OAuth users
        name: name || email.split('@')[0],
        role: 'attendee',
      };
      user = await UserModel.create(userData);
      
      // Mark email as verified since it's from Google
      await UserModel.update(user.id, { email_verified: true });
    }

    // Track device if device_id is provided
    let currentDeviceId: string | undefined;
    if (device_id) {
      try {
        const device = await UserDeviceModel.upsert({
          user_id: user.id,
          device_id,
          device_name: device_name || null,
          device_type: device_type || null,
          fcm_token: fcm_token || null,
        });
        currentDeviceId = device.device_id;
      } catch (error) {
        console.error('Error tracking device:', error);
      }
    }

    // Send login alert to other devices if enabled
    if (user.login_alerts_enabled !== false && currentDeviceId) {
      try {
        const otherDeviceTokens = await UserDeviceModel.getFcmTokensForUser(
          user.id,
          currentDeviceId
        );

        if (otherDeviceTokens.length > 0) {
          const deviceInfo = device_name || device_type || 'a new device';
          await sendMulticastNotification(
            otherDeviceTokens,
            'New Login Detected',
            `Your account was logged in from ${deviceInfo} via Google Sign-In.`,
            {
              type: 'login_alert',
              device_id: currentDeviceId,
              device_name: deviceInfo,
              timestamp: new Date().toISOString(),
            }
          );
        }
      } catch (error) {
        console.error('Error sending login alert:', error);
      }
    }

    // Generate tokens
    const tokenPayload = {
      id: user.id,
      email: user.email,
      role: user.role,
    };

    const accessToken = generateAccessToken(tokenPayload);
    const refreshToken = generateRefreshToken(tokenPayload);

    // Remove password from response
    const { password_hash, ...userWithoutPassword } = user;

    res.json({
      success: true,
      message: 'Google authentication successful',
      data: {
        user: userWithoutPassword,
        accessToken,
        refreshToken,
      },
    });
  } catch (error: any) {
    console.error('Google auth error:', error);
    res.status(500).json({
      success: false,
      message: 'Google authentication failed',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};
```

### 2.2 Add Route

Add to `packages/backend/src/routes/authRoutes.ts`:

```typescript
import { googleAuth } from '../controllers/authController';

router.post('/google', googleAuth);
```

## Step 3: Frontend Implementation

### 3.1 Google Sign-In Service (Already Created)
✅ `packages/mobile-app/lib/core/services/google_signin_service.dart`

### 3.2 Update Auth Provider

Add to `packages/mobile-app/lib/core/providers/auth_provider.dart`:

```dart
Future<bool> loginWithGoogle({
  String? deviceId,
  String? deviceName,
  String? deviceType,
  String? fcmToken,
}) async {
  state = state.copyWith(isLoading: true, error: null);
  
  try {
    final googleSignInService = GoogleSignInService();
    final auth = await googleSignInService.signIn();
    
    if (auth == null || auth.idToken == null) {
      state = state.copyWith(
        isLoading: false,
        error: 'Google Sign-In was canceled',
      );
      return false;
    }

    final loginData = {
      'idToken': auth.idToken,
    };
    
    if (deviceId != null) loginData['device_id'] = deviceId;
    if (deviceName != null) loginData['device_name'] = deviceName;
    if (deviceType != null) loginData['device_type'] = deviceType;
    if (fcmToken != null) loginData['fcm_token'] = fcmToken;
    
    final response = await _apiClient.post(
      '/auth/google',
      data: loginData,
    );

    if (response['success'] == true) {
      final accessToken = response['data']['accessToken'];
      final refreshToken = response['data']['refreshToken'];
      final user = response['data']['user'];

      await storage.write(key: AppConstants.accessTokenKey, value: accessToken);
      await storage.write(key: AppConstants.refreshTokenKey, value: refreshToken);
      await storage.write(key: AppConstants.userDataKey, value: jsonEncode(user));

      state = state.copyWith(
        isAuthenticated: true,
        accessToken: accessToken,
        user: user,
        isLoading: false,
      );
      return true;
    } else {
      state = state.copyWith(
        isLoading: false,
        error: response['message'] ?? 'Google Sign-In failed',
      );
      return false;
    }
  } catch (e) {
    String errorMessage = 'Google Sign-In failed';
    if (e is String) {
      errorMessage = e;
    } else {
      errorMessage = e.toString();
      if (errorMessage.contains('Exception:')) {
        errorMessage = errorMessage.split('Exception:').last.trim();
      }
    }
    state = state.copyWith(
      isLoading: false,
      error: errorMessage,
    );
    return false;
  }
}
```

### 3.3 Add Google Sign-In Button to Login Screen

Add to `packages/mobile-app/lib/features/auth/presentation/screens/login_screen.dart`:

```dart
// After the login button, add:
const SizedBox(height: 24),
// Divider with "OR"
Row(
  children: [
    Expanded(child: Divider(color: AppTheme.borderColor)),
    Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16),
      child: Text(
        'OR',
        style: AppTheme.bodySmall.copyWith(
          color: AppTheme.textSecondary,
        ),
      ),
    ),
    Expanded(child: Divider(color: AppTheme.borderColor)),
  ],
),
const SizedBox(height: 24),
// Google Sign-In Button
OutlinedButton.icon(
  onPressed: _isLoading ? null : _handleGoogleSignIn,
  style: OutlinedButton.styleFrom(
    padding: const EdgeInsets.symmetric(vertical: 16),
    shape: RoundedRectangleBorder(
      borderRadius: BorderRadius.circular(16),
    ),
    side: BorderSide(color: AppTheme.borderColor),
  ),
  icon: Image.asset(
    'assets/icons/google.png', // Add Google icon
    width: 24,
    height: 24,
  ),
  label: Text(
    'Continue with Google',
    style: AppTheme.bodyLarge.copyWith(
      color: AppTheme.textPrimary,
      fontWeight: FontWeight.w600,
    ),
  ),
),

// Add handler method:
Future<void> _handleGoogleSignIn() async {
  final deviceInfo = await DeviceInfo.getAllDeviceInfo();
  final fcmService = FCMService();
  final fcmToken = fcmService.getToken();
  
  final success = await ref.read(authProvider.notifier).loginWithGoogle(
    deviceId: deviceInfo['device_id'],
    deviceName: deviceInfo['device_name'],
    deviceType: deviceInfo['device_type'],
    fcmToken: fcmToken,
  );

  if (success && mounted) {
    Navigator.of(context).pushReplacementNamed('/home');
  } else if (mounted) {
    final errorMessage = ref.read(authProvider).error ?? 'Google Sign-In failed';
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(errorMessage),
        backgroundColor: AppTheme.errorColor,
        duration: const Duration(seconds: 3),
      ),
    );
  }
}
```

## Step 4: Configure Google OAuth

### 4.1 Get Google OAuth Credentials

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a project or select existing
3. Enable Google+ API
4. Go to "Credentials" → "Create Credentials" → "OAuth 2.0 Client ID"
5. Configure:
   - Application type: Web application
   - Authorized redirect URIs: Your backend URL
6. Copy Client ID and Client Secret

### 4.2 Configure Backend

Add to `packages/backend/.env`:

```env
GOOGLE_CLIENT_ID=your-google-client-id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=your-google-client-secret
```

### 4.3 Configure Android

1. In Google Cloud Console, create an Android OAuth client
2. Use package name: `com.passpro.mobileapp`
3. Get SHA-1 fingerprint: `keytool -list -v -keystore ~/.android/debug.keystore -alias androiddebugkey -storepass android -keypass android`
4. Add SHA-1 to Android OAuth client

### 4.4 Configure iOS

1. In Google Cloud Console, create an iOS OAuth client
2. Use bundle ID: `com.passpro.mobileapp`
3. Add to `ios/Runner/Info.plist`:
```xml
<key>CFBundleURLTypes</key>
<array>
  <dict>
    <key>CFBundleTypeRole</key>
    <string>Editor</string>
    <key>CFBundleURLSchemes</key>
    <array>
      <string>com.googleusercontent.apps.YOUR-CLIENT-ID</string>
    </array>
  </dict>
</array>
```

## Step 5: Test

1. Run the app
2. Click "Continue with Google"
3. Select Google account
4. Should login/create account automatically

## Notes

- First-time Google users are automatically registered
- Email is automatically verified for Google users
- Login alerts work with Google Sign-In
- Device tracking works with Google Sign-In

