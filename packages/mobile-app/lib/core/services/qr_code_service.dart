import 'dart:convert';
import 'package:crypto/crypto.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import '../constants/app_constants.dart';

class QRCodeService {
  final FlutterSecureStorage _storage = const FlutterSecureStorage();

  /// Generate QR code data with dynamic refresh capability
  Future<Map<String, dynamic>> generateQRCodeData({
    required String ticketId,
    required String purchaseId,
    required String eventId,
    required String userId,
  }) async {
    final timestamp = DateTime.now().millisecondsSinceEpoch;
    final nonce = _generateNonce();
    
    final qrData = {
      'ticketId': ticketId,
      'purchaseId': purchaseId,
      'eventId': eventId,
      'userId': userId,
      'timestamp': timestamp,
      'nonce': nonce,
    };

    // Get token for signature
    final token = await _storage.read(key: AppConstants.tokenKey);
    if (token != null) {
      final signature = _generateSignature(jsonEncode(qrData), token);
      qrData['signature'] = signature;
    }

    return qrData;
  }

  /// Validate QR code offline
  bool validateQRCodeOffline(String qrCodeString, String token) {
    try {
      final qrData = jsonDecode(qrCodeString) as Map<String, dynamic>;
      
      if (!qrData.containsKey('signature')) {
        return false;
      }

      final signature = qrData.remove('signature') as String;
      final dataString = jsonEncode(qrData);
      final expectedSignature = _generateSignature(dataString, token);

      if (signature != expectedSignature) {
        return false;
      }

      // Check expiry (5 minutes)
      final timestamp = qrData['timestamp'] as int;
      final expiryTime = timestamp + AppConstants.qrCodeRefreshInterval.inMilliseconds;
      
      return DateTime.now().millisecondsSinceEpoch < expiryTime;
    } catch (e) {
      return false;
    }
  }

  /// Check if QR code needs refresh
  bool needsRefresh(int timestamp) {
    final expiryTime = timestamp + AppConstants.qrCodeRefreshInterval.inMilliseconds;
    final timeUntilExpiry = expiryTime - DateTime.now().millisecondsSinceEpoch;
    return timeUntilExpiry < 60000; // Refresh if less than 1 minute left
  }

  String _generateNonce() {
    return DateTime.now().millisecondsSinceEpoch.toString() +
        (1000 + (9999 - 1000) * (DateTime.now().microsecond / 1000000)).toString();
  }

  String _generateSignature(String data, String secret) {
    final key = utf8.encode(secret);
    final bytes = utf8.encode(data);
    final hmacSha256 = Hmac(sha256, key);
    final digest = hmacSha256.convert(bytes);
    return digest.toString();
  }
}

