import '../network/api_client.dart';
import 'package:package_info_plus/package_info_plus.dart';

class SettingsService {
  final ApiClient _apiClient = ApiClient();
  Map<String, dynamic>? _cachedSettings;
  DateTime? _cacheTimestamp;
  static const Duration _cacheDuration = Duration(minutes: 5);

  /// Get all public settings from the server
  Future<Map<String, dynamic>> getSettings({bool forceRefresh = false}) async {
    try {
      // Return cached settings if still valid and not forcing refresh
      if (!forceRefresh &&
          _cachedSettings != null &&
          _cacheTimestamp != null &&
          DateTime.now().difference(_cacheTimestamp!) < _cacheDuration) {
        return _cachedSettings!;
      }

      final response = await _apiClient.get('/settings');
      final settings = response['data'] as Map<String, dynamic>;

      // Cache the settings
      _cachedSettings = settings;
      _cacheTimestamp = DateTime.now();

      return settings;
    } catch (e) {
      // Return cached settings if available, even if expired
      if (_cachedSettings != null) {
        return _cachedSettings!;
      }
      // Return empty settings map instead of throwing to prevent infinite retries
      return <String, dynamic>{};
    }
  }

  /// Get home banner settings
  Future<Map<String, dynamic>?> getHomeBanner() async {
    try {
      final settings = await getSettings();
      
      if (settings['home_banner_enabled'] == true &&
          settings['home_banner_image_url'] != null &&
          settings['home_banner_image_url'].toString().isNotEmpty) {
        return {
          'enabled': true,
          'imageUrl': settings['home_banner_image_url'],
          'linkUrl': settings['home_banner_link_url'] ?? '',
          'position': settings['home_banner_position'] ?? 'top',
        };
      }
      return null;
    } catch (e) {
      return null;
    }
  }

  /// Get middle banner settings (after featured events)
  Future<Map<String, dynamic>?> getMiddleBanner() async {
    try {
      final settings = await getSettings();
      
      if (settings['middle_banner_enabled'] == true &&
          settings['middle_banner_image_url'] != null &&
          settings['middle_banner_image_url'].toString().isNotEmpty) {
        return {
          'enabled': true,
          'imageUrl': settings['middle_banner_image_url'],
          'linkUrl': settings['middle_banner_link_url'] ?? '',
          'position': settings['middle_banner_position'] ?? 'middle',
        };
      }
      return null;
    } catch (e) {
      return null;
    }
  }

  /// Get all banners as an array (for carousel)
  Future<List<Map<String, String>>> getBanners() async {
    try {
      final settings = await getSettings();
      
      // Check if banners array exists (new format)
      if (settings['banners'] != null && settings['banners'] is List) {
        final bannersList = settings['banners'] as List;
        return bannersList.map((banner) {
          return {
            'imageUrl': banner['imageUrl']?.toString() ?? '',
            'linkUrl': banner['linkUrl']?.toString() ?? '',
          };
        }).where((banner) => banner['imageUrl']?.isNotEmpty ?? false).toList();
      }
      
      // Fallback to legacy single banner format
      final homeBanner = await getHomeBanner();
      if (homeBanner != null) {
        return [
          {
            'imageUrl': homeBanner['imageUrl']?.toString() ?? '',
            'linkUrl': homeBanner['linkUrl']?.toString() ?? '',
          }
        ];
      }
      
      return [];
    } catch (e) {
      return [];
    }
  }

  /// Get event detail banner settings
  Future<Map<String, dynamic>?> getEventDetailBanner() async {
    try {
      final settings = await getSettings();
      
      if (settings['event_detail_banner_enabled'] == true &&
          settings['event_detail_banner_image_url'] != null &&
          settings['event_detail_banner_image_url'].toString().isNotEmpty) {
        return {
          'enabled': true,
          'imageUrl': settings['event_detail_banner_image_url'],
          'linkUrl': settings['event_detail_banner_link_url'] ?? '',
        };
      }
      return null;
    } catch (e) {
      return null;
    }
  }

  /// Check if maintenance mode is enabled
  Future<bool> isMaintenanceModeEnabled() async {
    try {
      final settings = await getSettings();
      return settings['maintenance_mode_enabled'] == true;
    } catch (e) {
      return false;
    }
  }

  /// Get maintenance message
  Future<String> getMaintenanceMessage() async {
    try {
      final settings = await getSettings();
      return settings['maintenance_message'] ?? 
          'We are currently performing maintenance. Please check back soon.';
    } catch (e) {
      return 'We are currently performing maintenance. Please check back soon.';
    }
  }

  /// Check if app update is required
  Future<Map<String, dynamic>?> checkAppVersion() async {
    try {
      final settings = await getSettings();
      final minVersion = settings['min_app_version'] as String?;
      final forceUpdate = settings['force_update_enabled'] == true;

      if (minVersion == null) {
        return null;
      }

      // Get current app version
      final packageInfo = await PackageInfo.fromPlatform();
      final currentVersion = packageInfo.version;

      // Compare versions (simple string comparison - you might want to use a proper version comparison library)
      if (_compareVersions(currentVersion, minVersion) < 0) {
        return {
          'updateRequired': true,
          'forceUpdate': forceUpdate,
          'currentVersion': currentVersion,
          'minVersion': minVersion,
          'message': settings['force_update_message'] ?? 
              'Please update the app to continue using Passpro.',
          'updateUrl': settings['force_update_url'] ?? '',
        };
      }

      return null;
    } catch (e) {
      return null;
    }
  }

  /// Compare two version strings (returns -1 if v1 < v2, 0 if equal, 1 if v1 > v2)
  int _compareVersions(String v1, String v2) {
    final parts1 = v1.split('.').map((e) => int.tryParse(e) ?? 0).toList();
    final parts2 = v2.split('.').map((e) => int.tryParse(e) ?? 0).toList();

    // Pad with zeros to make equal length
    while (parts1.length < parts2.length) parts1.add(0);
    while (parts2.length < parts1.length) parts2.add(0);

    for (int i = 0; i < parts1.length; i++) {
      if (parts1[i] < parts2[i]) return -1;
      if (parts1[i] > parts2[i]) return 1;
    }
    return 0;
  }

  /// Check if a feature is enabled
  Future<bool> isFeatureEnabled(String featureName) async {
    try {
      final settings = await getSettings();
      final key = 'feature_${featureName}_enabled';
      return settings[key] != false; // Default to true if not set
    } catch (e) {
      return true; // Default to enabled if error
    }
  }

  /// Clear cached settings
  void clearCache() {
    _cachedSettings = null;
    _cacheTimestamp = null;
  }
}

