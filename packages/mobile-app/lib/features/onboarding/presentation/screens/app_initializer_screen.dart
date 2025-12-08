import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile_app/core/services/app_initializer.dart';
import 'package:mobile_app/features/onboarding/presentation/screens/onboarding_screen.dart';
import 'package:mobile_app/features/auth/presentation/screens/login_screen.dart';
import 'package:mobile_app/features/navigation/presentation/screens/main_navigation_screen.dart';
import 'package:mobile_app/features/onboarding/presentation/screens/maintenance_screen.dart';
import 'package:mobile_app/features/onboarding/presentation/screens/update_required_screen.dart';

/// Transparent screen that handles app initialization and navigation
/// Native splash screen remains visible during this process
class AppInitializerScreen extends ConsumerStatefulWidget {
  const AppInitializerScreen({super.key});

  @override
  ConsumerState<AppInitializerScreen> createState() => _AppInitializerScreenState();
}

class _AppInitializerScreenState extends ConsumerState<AppInitializerScreen> {
  @override
  void initState() {
    super.initState();
    _initialize();
  }

  Future<void> _initialize() async {
    final result = await AppInitializer.initialize(
      ref: ref,
      context: context,
    );

    if (!mounted) return;

    // Navigate based on initialization result
    Widget nextScreen;
    switch (result.route) {
      case InitialRoute.maintenance:
        nextScreen = MaintenanceScreen(message: result.maintenanceMessage ?? '');
        break;
      case InitialRoute.updateRequired:
        nextScreen = UpdateRequiredScreen(
          message: result.updateMessage ?? '',
          updateUrl: result.updateUrl ?? '',
        );
        break;
      case InitialRoute.home:
        nextScreen = const MainNavigationScreen();
        break;
      case InitialRoute.login:
        nextScreen = const LoginScreen();
        break;
      case InitialRoute.onboarding:
        nextScreen = const OnboardingScreen();
        break;
    }

    Navigator.of(context).pushReplacement(
      MaterialPageRoute(builder: (_) => nextScreen),
    );
  }

  @override
  Widget build(BuildContext context) {
    // Completely transparent - native splash continues to show
    return const Scaffold(
      backgroundColor: Colors.transparent,
      body: SizedBox.shrink(),
    );
  }
}

