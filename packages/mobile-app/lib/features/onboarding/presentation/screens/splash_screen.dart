import 'package:flutter/material.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile_app/core/constants/app_constants.dart';
import 'package:mobile_app/features/onboarding/presentation/screens/onboarding_screen.dart';

class SplashScreen extends ConsumerStatefulWidget {
  const SplashScreen({super.key});

  @override
  ConsumerState<SplashScreen> createState() => _SplashScreenState();
}

class _SplashScreenState extends ConsumerState<SplashScreen> {
  @override
  void initState() {
    super.initState();
    debugPrint('🚀 SplashScreen: initState called');
    WidgetsBinding.instance.addPostFrameCallback((_) {
      debugPrint('🚀 SplashScreen: PostFrameCallback - starting navigation');
      _navigateToOnboarding();
    });
  }

  Future<void> _navigateToOnboarding() async {
    debugPrint('🚀 SplashScreen: _navigateToOnboarding called');
    
    // Wait for 2 seconds
    await Future.delayed(const Duration(seconds: 2));
    debugPrint('🚀 SplashScreen: Delay completed');

    if (!mounted) {
      debugPrint('🚀 SplashScreen: Not mounted, returning');
      return;
    }

    debugPrint('🚀 SplashScreen: Navigating to OnboardingScreen');
    // Navigate to onboarding
    Navigator.of(context).pushReplacement(
      MaterialPageRoute(builder: (_) => const OnboardingScreen()),
    );
  }

  @override
  Widget build(BuildContext context) {
    debugPrint('🚀 SplashScreen: build() called');
    return Scaffold(
      backgroundColor: Colors.white,
      body: Center(
        child: Image.asset(
          AppConstants.logoLight,
          width: 100,
          height: 100,
          fit: BoxFit.contain,
          errorBuilder: (context, error, stackTrace) {
            debugPrint('🚀 SplashScreen: Logo failed to load: $error');
            // If logo fails to load, show a placeholder
            return Container(
              width: 100,
              height: 100,
              color: Colors.grey[200],
              child: const Icon(
                Icons.event,
                size: 50,
                color: Colors.grey,
              ),
            );
          },
        ),
      ),
    );
  }
}
