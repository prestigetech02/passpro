import 'dart:io';
import 'package:flutter/foundation.dart';

class AppConstants {
  // API Configuration
  static const String productionBaseUrl = 'https://api.passproafrica.com.ng';
  
  // Development URLs
  static const bool usePhysicalDevice = false;
  static const String physicalDeviceIp = '192.168.1.100';
  
  static String get baseUrl {
    if (kReleaseMode) {
      return productionBaseUrl;
    }
    
    if (usePhysicalDevice) {
      return productionBaseUrl;
    }
    
    if (Platform.isAndroid) {
      return 'http://10.0.2.2:5000';
    } else if (Platform.isIOS) {
      return 'http://localhost:5000';
    }
    
    return productionBaseUrl;
  }
  
  static const String apiVersion = 'v1';
  static String get apiBaseUrl => '$baseUrl/api/$apiVersion';

  // App Info
  static const String appName = 'Passpro Verifier';
  static const String appVersion = '1.0.0';

  // Storage Keys
  static const String tokenKey = 'auth_token';
  static const String refreshTokenKey = 'refresh_token';
  static const String userDataKey = 'user_data';
  static const String scannerIdKey = 'scanner_id';
  static const String offlineScansKey = 'offline_scans';
  static const String hasSeenOnboardingKey = 'has_seen_onboarding';
  
  // Image Paths
  static const String logoLight = 'assets/images/logo-light.png';
  static const String logoDark = 'assets/images/logo-dark.png';
  static const String logoIcon = 'assets/images/logo-icon.png';
  
  // QR Code Validation
  static const int qrCodeExpiryMinutes = 5;
  static const int offlineSyncInterval = 30000; // 30 seconds
  
  // Timeouts
  static const Duration apiTimeout = Duration(seconds: 30);
  static const Duration connectionTimeout = Duration(seconds: 20);
}

