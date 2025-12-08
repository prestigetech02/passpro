import 'package:flutter/services.dart';
import 'package:local_auth/local_auth.dart';
import 'package:shared_preferences/shared_preferences.dart';

class BiometricService {
  static const String _biometricEnabledKey = 'biometric_enabled';
  final LocalAuthentication _localAuth = LocalAuthentication();

  /// Check if biometric authentication is available on the device
  Future<bool> isAvailable() async {
    try {
      final bool canCheckBiometrics = await _localAuth.canCheckBiometrics;
      final bool isDeviceSupported = await _localAuth.isDeviceSupported();
      return canCheckBiometrics && isDeviceSupported;
    } catch (e) {
      return false;
    }
  }

  /// Get available biometric types on the device
  Future<List<BiometricType>> getAvailableBiometrics() async {
    try {
      return await _localAuth.getAvailableBiometrics();
    } catch (e) {
      return [];
    }
  }

  /// Get a user-friendly name for the biometric type
  String getBiometricTypeName(List<BiometricType> types) {
    if (types.isEmpty) return 'Biometric';
    if (types.contains(BiometricType.face)) return 'Face ID';
    if (types.contains(BiometricType.fingerprint)) return 'Fingerprint';
    if (types.contains(BiometricType.iris)) return 'Iris';
    if (types.contains(BiometricType.strong)) return 'Biometric';
    if (types.contains(BiometricType.weak)) return 'Biometric';
    return 'Biometric';
  }

  /// Authenticate using biometrics
  /// Returns a map with 'success' boolean and optional 'error' message
  Future<Map<String, dynamic>> authenticateWithError({
    String reason = 'Please authenticate to continue',
    bool useErrorDialogs = true,
    bool stickyAuth = true,
  }) async {
    try {
      final bool isAvailable = await this.isAvailable();
      if (!isAvailable) {
        return {
          'success': false,
          'error': 'Biometric authentication is not available on this device',
        };
      }

      // Check if biometrics are enrolled
      final availableBiometrics = await getAvailableBiometrics();
      if (availableBiometrics.isEmpty) {
        return {
          'success': false,
          'error': 'No biometrics enrolled. Please set up Face ID or Fingerprint in your device settings.',
        };
      }

      final bool didAuthenticate = await _localAuth.authenticate(
        localizedReason: reason,
        options: AuthenticationOptions(
          useErrorDialogs: useErrorDialogs,
          stickyAuth: stickyAuth,
          biometricOnly: true,
        ),
      );

      if (didAuthenticate) {
        return {'success': true};
      } else {
        return {
          'success': false,
          'error': 'Authentication cancelled',
        };
      }
    } on PlatformException catch (e) {
      // Handle platform-specific errors
      String errorMessage = 'Authentication failed';
      
      if (e.code == 'NotAvailable') {
        errorMessage = 'Biometric authentication is not available';
      } else if (e.code == 'NotEnrolled') {
        errorMessage = 'No biometrics enrolled. Please set up Face ID or Fingerprint in your device settings.';
      } else if (e.code == 'LockedOut') {
        errorMessage = 'Biometric authentication is temporarily locked. Please use your device passcode and try again later.';
      } else if (e.code == 'PermanentlyLockedOut') {
        errorMessage = 'Biometric authentication is permanently locked. Please set up a new biometric in device settings.';
      } else if (e.code == 'UserCancel') {
        errorMessage = 'Authentication cancelled';
      } else if (e.code == 'AuthenticationFailed') {
        errorMessage = 'Authentication failed. Please try again.';
      } else {
        errorMessage = e.message ?? 'Authentication error: ${e.code}';
      }
      
      return {
        'success': false,
        'error': errorMessage,
      };
    } catch (e) {
      return {
        'success': false,
        'error': 'An unexpected error occurred: ${e.toString()}',
      };
    }
  }

  /// Authenticate using biometrics (backward compatibility)
  Future<bool> authenticate({
    String reason = 'Please authenticate to continue',
    bool useErrorDialogs = true,
    bool stickyAuth = true,
  }) async {
    final result = await authenticateWithError(
      reason: reason,
      useErrorDialogs: useErrorDialogs,
      stickyAuth: stickyAuth,
    );
    return result['success'] ?? false;
  }

  /// Check if biometric authentication is enabled in app settings
  Future<bool> isBiometricEnabled() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      return prefs.getBool(_biometricEnabledKey) ?? false;
    } catch (e) {
      return false;
    }
  }

  /// Enable or disable biometric authentication in app settings
  Future<bool> setBiometricEnabled(bool enabled) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      return await prefs.setBool(_biometricEnabledKey, enabled);
    } catch (e) {
      return false;
    }
  }

  /// Stop authentication (if in progress)
  Future<void> stopAuthentication() async {
    try {
      await _localAuth.stopAuthentication();
    } catch (e) {
      // Ignore errors when stopping
    }
  }
}

