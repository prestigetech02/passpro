import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:verifier_app/core/constants/app_constants.dart';
import 'package:verifier_app/core/services/auth_service.dart';
import 'package:verifier_app/features/onboarding/presentation/screens/onboarding_screen.dart';
import 'package:verifier_app/features/auth/presentation/screens/login_screen.dart';
import 'package:verifier_app/features/dashboard/presentation/screens/dashboard_screen.dart';
import 'package:shared_preferences/shared_preferences.dart';

class SplashScreen extends ConsumerStatefulWidget {
  const SplashScreen({super.key});

  @override
  ConsumerState<SplashScreen> createState() => _SplashScreenState();
}

class _SplashScreenState extends ConsumerState<SplashScreen> {
  @override
  void initState() {
    super.initState();
    _navigateToNext();
  }

  Future<void> _navigateToNext() async {
    // Wait for 2 seconds
    await Future.delayed(const Duration(seconds: 2));

    if (!mounted) return;

    // Check if user has seen onboarding
    final prefs = await SharedPreferences.getInstance();
    final hasSeenOnboarding = prefs.getBool(AppConstants.hasSeenOnboardingKey) ?? false;
    
    // Check if user is authenticated
    final authService = AuthService();
    final isAuthenticated = await authService.isAuthenticated();

    if (!hasSeenOnboarding) {
      // Navigate to onboarding
      Navigator.of(context).pushReplacement(
        MaterialPageRoute(builder: (_) => const OnboardingScreen()),
      );
    } else if (isAuthenticated) {
      // User is logged in, navigate to dashboard
      Navigator.of(context).pushReplacement(
        MaterialPageRoute(builder: (_) => const DashboardScreen()),
      );
    } else {
      // Navigate to login
      Navigator.of(context).pushReplacement(
        MaterialPageRoute(builder: (_) => const LoginScreen()),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final screenWidth = MediaQuery.of(context).size.width;
    final logoSize = (screenWidth * 0.3).clamp(80.0, 100.0);

    return Scaffold(
      backgroundColor: Colors.white,
      body: Center(
        child: Image.asset(
          AppConstants.logoLight,
          width: logoSize,
          height: logoSize,
          fit: BoxFit.contain,
          errorBuilder: (context, error, stackTrace) {
            // Fallback if logo doesn't exist
            return Icon(
              Icons.qr_code_scanner,
              size: logoSize,
              color: const Color(0xFFFF8200), // Orange primary color
            );
          },
        ),
      ),
    );
  }
}

