import 'package:flutter/material.dart';
import 'package:mobile_app/core/services/settings_service.dart';
import 'package:mobile_app/core/providers/auth_provider.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

class AppInitializer {
  static final SettingsService _settingsService = SettingsService();

  /// Initialize app and determine the initial route
  static Future<InitialRouteResult> initialize({
    required WidgetRef ref,
    required BuildContext context,
  }) async {
    // Preload onboarding images in background (don't wait)
    _preloadOnboardingImages(context);

    // Check maintenance mode and app version in parallel
    final maintenanceCheck = _checkMaintenanceMode();
    final versionCheck = _checkAppVersion();

    // Wait for checks (with minimum 1 second for native splash visibility)
    await Future.wait([
      maintenanceCheck,
      versionCheck,
      Future.delayed(const Duration(seconds: 1)), // Minimum time for native splash
    ]);

    // Check maintenance mode first
    final isMaintenanceMode = await maintenanceCheck;
    if (isMaintenanceMode) {
      final message = await _settingsService.getMaintenanceMessage();
      return InitialRouteResult(
        route: InitialRoute.maintenance,
        maintenanceMessage: message,
      );
    }

    // Check app version
    final versionInfo = await versionCheck;
    if (versionInfo != null && versionInfo['forceUpdate'] == true) {
      return InitialRouteResult(
        route: InitialRoute.updateRequired,
        updateMessage: versionInfo['message'] as String,
        updateUrl: versionInfo['updateUrl'] as String? ?? '',
      );
    }

    // Check authentication
    final authState = ref.read(authProvider);
    if (authState.isAuthenticated) {
      return InitialRouteResult(route: InitialRoute.home);
    }

    // Default to onboarding
    return InitialRouteResult(route: InitialRoute.onboarding);
  }

  /// Preload onboarding images in background
  static void _preloadOnboardingImages(BuildContext context) {
    final onboardingImages = [
      'assets/images/onboarding_1.jpg',
      'assets/images/onboarding_3.jpg',
    ];

    // Preload images in background (don't block)
    Future.wait(
      onboardingImages.map((path) => precacheImage(
        AssetImage(path),
        context,
      )),
    ).catchError((error) {
      debugPrint('Error preloading images: $error');
      return <void>[];
    });
  }

  static Future<bool> _checkMaintenanceMode() async {
    try {
      return await _settingsService.isMaintenanceModeEnabled();
    } catch (e) {
      debugPrint('Maintenance check error: $e');
      return false;
    }
  }

  static Future<Map<String, dynamic>?> _checkAppVersion() async {
    try {
      return await _settingsService.checkAppVersion();
    } catch (e) {
      debugPrint('Version check error: $e');
      return null;
    }
  }
}

enum InitialRoute {
  onboarding,
  login,
  home,
  maintenance,
  updateRequired,
}

class InitialRouteResult {
  final InitialRoute route;
  final String? maintenanceMessage;
  final String? updateMessage;
  final String? updateUrl;

  InitialRouteResult({
    required this.route,
    this.maintenanceMessage,
    this.updateMessage,
    this.updateUrl,
  });
}

