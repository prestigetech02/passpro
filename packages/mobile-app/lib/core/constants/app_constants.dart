import 'dart:io';
import 'package:flutter/foundation.dart';

class AppConstants {
  // API Configuration
  // Production URL (used in release builds)
  // This URL is used when building release APK: flutter build apk --release
  // ⚠️ IMPORTANT: Make sure this matches your Laravel backend server port (default: 8000)
  static const String productionBaseUrl = 'https://api.passproafrica.com.ng';
  
  // Development URLs (used in debug mode only)
  // - Android Emulator: uses 10.0.2.2 (maps to host machine's localhost) - DEFAULT
  // - iOS Simulator: uses localhost - DEFAULT
  // - Physical Device: use --dart-define flags (see usage below)
  // 
  // Backend: Laravel (runs on port 8000 by default)
  // API Base: http://localhost:8000/api/v1
  
  // Environment variables (set via --dart-define flags)
  // Usage for physical device:
  //   flutter run --dart-define=USE_PHYSICAL_DEVICE=true --dart-define=PHYSICAL_DEVICE_IP=192.168.1.100
  //   flutter run --dart-define=USE_PHYSICAL_DEVICE=true --dart-define=PHYSICAL_DEVICE_IP=192.168.1.100 --dart-define=LOCAL_BACKEND_PORT=8000
  
  // Set to true when testing on physical device (via --dart-define=USE_PHYSICAL_DEVICE=true)
  // Default: false (uses emulator/simulator)
  static bool get usePhysicalDevice {
    return const bool.fromEnvironment('USE_PHYSICAL_DEVICE', defaultValue: false);
  }
  
  // Your computer's IP address on local network
  // Set via: --dart-define=PHYSICAL_DEVICE_IP=192.168.1.100
  // Find your IP: Windows (ipconfig), Mac/Linux (ifconfig or ip addr)
  static String get physicalDeviceIp {
    return const String.fromEnvironment('PHYSICAL_DEVICE_IP', defaultValue: '');
  }
  
  // Local backend port
  // Laravel default port: 8000
  // Set via: --dart-define=LOCAL_BACKEND_PORT=8000
  // Default: 8000 (Laravel's default port)
  static int get localBackendPort {
    final portStr = const String.fromEnvironment('LOCAL_BACKEND_PORT', defaultValue: '8000');
    return int.tryParse(portStr) ?? 8000;
  }
  
  static String get baseUrl {
    // RELEASE MODE: Always use production URL
    // This ensures release APKs connect to live API without needing local network
    if (kReleaseMode) {
      if (kDebugMode) {
        // This should never happen, but log for safety
        print('⚠️ WARNING: Both kReleaseMode and kDebugMode are true');
      }
      print('🚀 RELEASE MODE: Using production URL: $productionBaseUrl');
      return productionBaseUrl;
    }
    
    // DEBUG MODE: Use local development URLs
    String debugUrl;
    
    // Check if physical device mode is enabled via environment variable
    final usePhysical = usePhysicalDevice;
    final deviceIp = physicalDeviceIp;
    final port = localBackendPort;
    
    if (usePhysical && deviceIp.isNotEmpty) {
      // Physical device testing: use your computer's IP address from environment variable
      debugUrl = 'http://$deviceIp:$port';
      print('═══════════════════════════════════════════════════════════');
      print('📱 DEBUG MODE (Physical Device)');
      print('🌐 Base URL: $debugUrl');
      print('🔗 API Base URL: $debugUrl/api/$apiVersion');
      print('📝 Configured via: --dart-define=USE_PHYSICAL_DEVICE=true --dart-define=PHYSICAL_DEVICE_IP=$deviceIp');
      print('═══════════════════════════════════════════════════════════');
    } else {
      // Emulator/Simulator: use platform-specific localhost mapping (default)
      if (Platform.isAndroid) {
        // Android emulator uses 10.0.2.2 to access host machine's localhost
        debugUrl = 'http://10.0.2.2:$port';
        print('═══════════════════════════════════════════════════════════');
        print('🤖 DEBUG MODE (Android Emulator)');
        print('🌐 Base URL: $debugUrl');
        print('🔗 API Base URL: $debugUrl/api/$apiVersion');
        print('💡 Note: 10.0.2.2 maps to your computer\'s localhost');
        if (usePhysical && deviceIp.isEmpty) {
          print('   ⚠️ WARNING: USE_PHYSICAL_DEVICE=true but PHYSICAL_DEVICE_IP not set. Using emulator URL.');
        }
        print('═══════════════════════════════════════════════════════════');
      } else if (Platform.isIOS) {
        // iOS simulator can use localhost directly
        debugUrl = 'http://localhost:$port';
        print('═══════════════════════════════════════════════════════════');
        print('🍎 DEBUG MODE (iOS Simulator)');
        print('🌐 Base URL: $debugUrl');
        print('🔗 API Base URL: $debugUrl/api/$apiVersion');
        if (usePhysical && deviceIp.isEmpty) {
          print('   ⚠️ WARNING: USE_PHYSICAL_DEVICE=true but PHYSICAL_DEVICE_IP not set. Using simulator URL.');
        }
        print('═══════════════════════════════════════════════════════════');
      } else {
        // Fallback for other platforms
        debugUrl = productionBaseUrl;
        print('⚠️ DEBUG MODE (Unknown Platform): Falling back to production URL: $debugUrl');
      }
    }
    
    return debugUrl;
  }
  
  static const String apiVersion = 'v1';
  static String get apiBaseUrl {
    final url = '$baseUrl/api/$apiVersion';
    // Ensure URL starts with http:// or https://
    if (!url.startsWith('http://') && !url.startsWith('https://')) {
      throw Exception('Invalid base URL: $baseUrl. URL must start with http:// or https://');
    }
    return url;
  }
  
  // Storage Keys
  static const String accessTokenKey = 'access_token';
  static const String refreshTokenKey = 'refresh_token';
  static const String userDataKey = 'user_data';
  static const String fcmTokenKey = 'fcm_token';
  
  // Image Paths
  static const String logoLight = 'assets/images/logo-light.png';
  static const String logoDark = 'assets/images/logo-dark.png';
  static const String logoIcon = 'assets/images/logo-icon.png';
  static const String logoIconWhiteBlue = 'assets/images/logo-icon-white-blue.png';
  
  // Fallback Images
  // Using a placeholder service for event images when URL is empty
  static const String eventPlaceholderImage = 'https://via.placeholder.com/800x600/FF6B35/FFFFFF?text=Event+Image';
  static const String avatarPlaceholderImage = 'https://via.placeholder.com/150/FF6B35/FFFFFF?text=User';
  
  // App Info
  static const String appName = 'Passpro';
  static const String appVersion = '1.0.0';
  
  // Validation
  static const int minPasswordLength = 8;
  static const int maxPasswordLength = 128;
  
  // Pagination
  static const int defaultPageSize = 20;
  static const int maxPageSize = 100;
  
  // Image Upload
  static const int maxImageSizeMB = 5;
  static const int maxImageSizeBytes = maxImageSizeMB * 1024 * 1024;
  
  // Date Formats
  static const String dateFormat = 'MMM dd, yyyy';
  static const String timeFormat = 'hh:mm a';
  static const String dateTimeFormat = 'MMM dd, yyyy • hh:mm a';
  
  // Timeouts - Increased for physical device connectivity and slow networks
  static const Duration apiTimeout = Duration(seconds: 90); // Increased for slow backend responses
  static const Duration connectionTimeout = Duration(seconds: 60); // Increased for slow connections
  static const Duration sendTimeout = Duration(seconds: 30); // Time to send request data
  
  // QR Code
  static const Duration qrCodeRefreshInterval = Duration(minutes: 5);
  
  // Socket
  static String get socketUrl => baseUrl;
  
  // Legacy token key (for backward compatibility)
  static const String tokenKey = accessTokenKey;
}
