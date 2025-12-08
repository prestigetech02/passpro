import 'dart:convert';
import 'package:crypto/crypto.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import '../constants/app_constants.dart';

class QRValidatorService {
  final FlutterSecureStorage _storage = const FlutterSecureStorage();

  /// Validate QR code offline (without API call)
  Future<Map<String, dynamic>> validateOffline(String qrCodeString) async {
    try {
      final qrData = jsonDecode(qrCodeString) as Map<String, dynamic>;
      
      if (!qrData.containsKey('signature')) {
        return {
          'valid': false,
          'error': 'Missing signature',
        };
      }

      final signature = qrData.remove('signature') as String;
      final dataString = jsonEncode(qrData);
      
      // Get token for signature verification
      final token = await _storage.read(key: AppConstants.tokenKey);
      if (token == null) {
        return {
          'valid': false,
          'error': 'Not authenticated',
        };
      }

      final expectedSignature = _generateSignature(dataString, token);

      if (signature != expectedSignature) {
        return {
          'valid': false,
          'error': 'Invalid signature',
        };
      }

      // Check expiry
      final timestamp = qrData['timestamp'] as int;
      final expiryTime = timestamp + (AppConstants.qrCodeExpiryMinutes * 60 * 1000);
      
      if (DateTime.now().millisecondsSinceEpoch > expiryTime) {
        return {
          'valid': false,
          'error': 'QR code expired',
          'data': qrData,
        };
      }

      return {
        'valid': true,
        'data': qrData,
      };
    } catch (e) {
      return {
        'valid': false,
        'error': 'Invalid QR code format: $e',
      };
    }
  }

  /// Validate QR code online (with API call for fraud checks)
  Future<Map<String, dynamic>> validateOnline(
    String qrCodeString,
    String scannerId,
  ) async {
    // First validate offline
    final offlineResult = await validateOffline(qrCodeString);
    
    if (!offlineResult['valid']) {
      return offlineResult;
    }

    // Then make API call for fraud checks
    // This will be implemented when API routes are ready
    // For now, return offline validation result
    return offlineResult;
  }

  String _generateSignature(String data, String secret) {
    final key = utf8.encode(secret);
    final bytes = utf8.encode(data);
    final hmacSha256 = Hmac(sha256, key);
    final digest = hmacSha256.convert(bytes);
    return digest.toString();
  }
}

