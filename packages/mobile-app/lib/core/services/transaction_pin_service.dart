import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:crypto/crypto.dart';
import 'dart:convert';

class TransactionPinService {
  static const String _pinKey = 'transaction_pin_hash';
  static const FlutterSecureStorage _storage = FlutterSecureStorage();

  /// Check if transaction PIN is set
  Future<bool> isPinSet() async {
    try {
      final pinHash = await _storage.read(key: _pinKey);
      return pinHash != null && pinHash.isNotEmpty;
    } catch (e) {
      return false;
    }
  }

  /// Set transaction PIN (with validation)
  Future<Map<String, dynamic>> setPin(String pin, String confirmPin) async {
    // Validate PIN format
    if (pin.length != 4) {
      return {
        'success': false,
        'error': 'PIN must be exactly 4 digits',
      };
    }

    if (!RegExp(r'^\d{4}$').hasMatch(pin)) {
      return {
        'success': false,
        'error': 'PIN must contain only digits',
      };
    }

    // Check if all digits are the same (e.g., 1111, 2222)
    if (pin[0] == pin[1] && pin[1] == pin[2] && pin[2] == pin[3]) {
      return {
        'success': false,
        'error': 'PIN cannot be all same digits',
      };
    }

    // Validate confirmation
    if (pin != confirmPin) {
      return {
        'success': false,
        'error': 'PINs do not match',
      };
    }

    try {
      // Hash the PIN before storing
      final pinHash = _hashPin(pin);
      await _storage.write(key: _pinKey, value: pinHash);
      
      return {
        'success': true,
        'message': 'Transaction PIN set successfully',
      };
    } catch (e) {
      return {
        'success': false,
        'error': 'Failed to save PIN: ${e.toString()}',
      };
    }
  }

  /// Verify transaction PIN
  Future<bool> verifyPin(String pin) async {
    try {
      final storedHash = await _storage.read(key: _pinKey);
      if (storedHash == null || storedHash.isEmpty) {
        return false;
      }

      final inputHash = _hashPin(pin);
      return storedHash == inputHash;
    } catch (e) {
      return false;
    }
  }

  /// Change transaction PIN (requires old PIN verification)
  Future<Map<String, dynamic>> changePin(String oldPin, String newPin, String confirmPin) async {
    // Verify old PIN first
    final isOldPinValid = await verifyPin(oldPin);
    if (!isOldPinValid) {
      return {
        'success': false,
        'error': 'Current PIN is incorrect',
      };
    }

    // Set new PIN (will validate format and confirmation)
    return await setPin(newPin, confirmPin);
  }

  /// Delete transaction PIN (for logout or account deletion)
  Future<void> deletePin() async {
    try {
      await _storage.delete(key: _pinKey);
    } catch (e) {
      // Silently fail
    }
  }

  /// Hash PIN using SHA-256
  String _hashPin(String pin) {
    final bytes = utf8.encode(pin);
    final hash = sha256.convert(bytes);
    return hash.toString();
  }
}

