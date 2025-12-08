import 'package:otp/otp.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:mobile_app/core/network/api_client.dart';

class TwoFactorService {
  static const String _twoFactorEnabledKey = 'two_factor_enabled';
  static const String _twoFactorSecretKey = 'two_factor_secret';
  final ApiClient? _apiClient;

  TwoFactorService({ApiClient? apiClient}) : _apiClient = apiClient;

  /// Generate a TOTP secret
  String generateSecret() {
    final randomBytes = List<int>.generate(20, (_) => DateTime.now().millisecondsSinceEpoch % 256);
    final secret = base32Encode(randomBytes);
    return secret;
  }

  /// Generate QR code data URL for authenticator app
  String generateQRCodeData({
    required String secret,
    required String accountName,
    required String issuer,
    int period = 30,
    int digits = 6,
    Algorithm algorithm = Algorithm.SHA1,
  }) {
    // Format: otpauth://totp/Issuer:AccountName?secret=SECRET&issuer=Issuer&algorithm=SHA1&digits=6&period=30
    final uri = 'otpauth://totp/${Uri.encodeComponent(issuer)}:${Uri.encodeComponent(accountName)}?'
        'secret=$secret'
        '&issuer=${Uri.encodeComponent(issuer)}'
        '&algorithm=${algorithm.name}'
        '&digits=$digits'
        '&period=$period';
    return uri;
  }

  /// Generate a TOTP code from secret
  String generateCode(String secret) {
    try {
      return OTP.generateTOTPCodeString(
        secret,
        DateTime.now().millisecondsSinceEpoch,
        length: 6,
        interval: 30,
        algorithm: Algorithm.SHA1,
        isGoogle: true,
      );
    } catch (e) {
      return '';
    }
  }

  /// Verify a TOTP code
  bool verifyCode(String secret, String code) {
    try {
      final currentCode = generateCode(secret);
      // Also check previous and next window for clock skew tolerance
      final previousCode = OTP.generateTOTPCodeString(
        secret,
        DateTime.now().subtract(const Duration(seconds: 30)).millisecondsSinceEpoch,
        length: 6,
        interval: 30,
        algorithm: Algorithm.SHA1,
        isGoogle: true,
      );
      final nextCode = OTP.generateTOTPCodeString(
        secret,
        DateTime.now().add(const Duration(seconds: 30)).millisecondsSinceEpoch,
        length: 6,
        interval: 30,
        algorithm: Algorithm.SHA1,
        isGoogle: true,
      );

      return code == currentCode || code == previousCode || code == nextCode;
    } catch (e) {
      return false;
    }
  }

  /// Check if 2FA is enabled
  Future<bool> isTwoFactorEnabled() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      return prefs.getBool(_twoFactorEnabledKey) ?? false;
    } catch (e) {
      return false;
    }
  }

  /// Get stored 2FA secret
  Future<String?> getStoredSecret() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      return prefs.getString(_twoFactorSecretKey);
    } catch (e) {
      return null;
    }
  }

  /// Store 2FA secret and enabled status
  Future<bool> setTwoFactorEnabled(bool enabled, {String? secret}) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setBool(_twoFactorEnabledKey, enabled);
      if (secret != null) {
        await prefs.setString(_twoFactorSecretKey, secret);
      }
      return true;
    } catch (e) {
      return false;
    }
  }

  /// Initialize 2FA setup (call backend to generate secret)
  Future<Map<String, dynamic>?> initializeSetup({
    required String email,
  }) async {
    try {
      if (_apiClient == null) {
        // If no API client, generate locally for demo
        final secret = generateSecret();
        return {
          'secret': secret,
          'qrCode': generateQRCodeData(
            secret: secret,
            accountName: email,
            issuer: 'PassPro',
          ),
        };
      }

      // Call backend API to initialize 2FA setup
      final response = await _apiClient!.post(
        '/auth/2fa/setup',
        data: {},
      );

      if (response['success'] == true) {
        final secret = response['data']['secret'];
        final qrCode = generateQRCodeData(
          secret: secret,
          accountName: email,
          issuer: 'PassPro',
        );
        return {
          'secret': secret,
          'qrCode': qrCode,
        };
      }
      return null;
    } catch (e) {
      // Fallback to local generation if API fails
      final secret = generateSecret();
      return {
        'secret': secret,
        'qrCode': generateQRCodeData(
          secret: secret,
          accountName: email,
          issuer: 'PassPro',
        ),
      };
    }
  }

  /// Enable 2FA with verification code
  Future<bool> enableTwoFactor({
    required String secret,
    required String verificationCode,
  }) async {
    try {
      // Verify the code first
      if (!verifyCode(secret, verificationCode)) {
        return false;
      }

      // Call backend API to enable 2FA
      if (_apiClient != null) {
        try {
          final response = await _apiClient!.post(
            '/auth/2fa/enable',
            data: {
              'secret': secret,
              'code': verificationCode,
            },
          );

          if (response['success'] == true) {
            await setTwoFactorEnabled(true, secret: secret);
            return true;
          }
          return false;
        } catch (e) {
          // If API call fails, still enable locally for demo
          await setTwoFactorEnabled(true, secret: secret);
          return true;
        }
      } else {
        // No API client, enable locally
        await setTwoFactorEnabled(true, secret: secret);
        return true;
      }
    } catch (e) {
      return false;
    }
  }

  /// Disable 2FA with verification code
  Future<bool> disableTwoFactor({
    required String verificationCode,
  }) async {
    try {
      final secret = await getStoredSecret();
      if (secret == null) {
        return false;
      }

      // Verify the code first
      if (!verifyCode(secret, verificationCode)) {
        return false;
      }

      // Call backend API to disable 2FA
      if (_apiClient != null) {
        try {
          final response = await _apiClient!.post(
            '/auth/2fa/disable',
            data: {
              'code': verificationCode,
            },
          );

          if (response['success'] == true) {
            await setTwoFactorEnabled(false);
            return true;
          }
          return false;
        } catch (e) {
          // If API call fails, still disable locally for demo
          await setTwoFactorEnabled(false);
          return true;
        }
      } else {
        // No API client, disable locally
        await setTwoFactorEnabled(false);
        return true;
      }
    } catch (e) {
      return false;
    }
  }

  /// Verify 2FA code (for login)
  Future<bool> verifyTwoFactorCode(String code) async {
    try {
      final secret = await getStoredSecret();
      if (secret == null) {
        return false;
      }

      if (_apiClient != null) {
        // Call backend API to verify
        try {
          final response = await _apiClient!.post(
            '/auth/2fa/verify',
            data: {'code': code},
          );
          return response['success'] == true;
        } catch (e) {
          // Fallback to local verification
          return verifyCode(secret, code);
        }
      } else {
        // Local verification
        return verifyCode(secret, code);
      }
    } catch (e) {
      return false;
    }
  }
}

/// Helper function to encode to base32
String base32Encode(List<int> bytes) {
  const base32Chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  final buffer = StringBuffer();
  
  int value = 0;
  int bits = 0;
  
  for (final byte in bytes) {
    value = (value << 8) | byte;
    bits += 8;
    
    while (bits >= 5) {
      buffer.write(base32Chars[(value >> (bits - 5)) & 31]);
      bits -= 5;
    }
  }
  
  if (bits > 0) {
    buffer.write(base32Chars[(value << (5 - bits)) & 31]);
  }
  
  return buffer.toString();
}

