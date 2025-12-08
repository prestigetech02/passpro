import 'dart:io';
import 'package:shared_preferences/shared_preferences.dart';

class DeviceInfo {
  static const String _deviceIdKey = 'device_id';
  static String? _deviceId;
  static String? _deviceName;
  static String? _deviceType;

  /// Get unique device ID (persisted across app restarts)
  static Future<String?> getDeviceId() async {
    if (_deviceId != null) return _deviceId;
    
    try {
      final prefs = await SharedPreferences.getInstance();
      _deviceId = prefs.getString(_deviceIdKey);
      
      if (_deviceId == null) {
        // Generate a new device ID
        if (Platform.isAndroid) {
          _deviceId = 'android_${DateTime.now().millisecondsSinceEpoch}_${DateTime.now().microsecondsSinceEpoch}';
        } else if (Platform.isIOS) {
          _deviceId = 'ios_${DateTime.now().millisecondsSinceEpoch}_${DateTime.now().microsecondsSinceEpoch}';
        } else {
          _deviceId = 'web_${DateTime.now().millisecondsSinceEpoch}_${DateTime.now().microsecondsSinceEpoch}';
        }
        
        // Save for future use
        await prefs.setString(_deviceIdKey, _deviceId!);
      }
      
      return _deviceId;
    } catch (e) {
      return null;
    }
  }

  /// Get device name
  static Future<String?> getDeviceName() async {
    if (_deviceName != null) return _deviceName;
    
    try {
      if (Platform.isAndroid) {
        _deviceName = 'Android Device';
      } else if (Platform.isIOS) {
        _deviceName = 'iOS Device';
      } else {
        _deviceName = 'Web Browser';
      }
      
      return _deviceName;
    } catch (e) {
      return null;
    }
  }

  /// Get device type
  static String? getDeviceType() {
    if (_deviceType != null) return _deviceType;
    
    if (Platform.isAndroid) {
      _deviceType = 'android';
    } else if (Platform.isIOS) {
      _deviceType = 'ios';
    } else {
      _deviceType = 'web';
    }
    
    return _deviceType;
  }

  /// Get all device info
  static Future<Map<String, String?>> getAllDeviceInfo() async {
    return {
      'device_id': await getDeviceId(),
      'device_name': await getDeviceName(),
      'device_type': getDeviceType(),
    };
  }
}

