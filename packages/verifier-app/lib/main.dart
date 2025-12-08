import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:verifier_app/core/theme/app_theme.dart';
import 'package:verifier_app/core/network/api_client.dart';
import 'package:verifier_app/features/onboarding/presentation/screens/splash_screen.dart';

void main() {
  // Initialize API client
  ApiClient.initialize();
  
  runApp(
    const ProviderScope(
      child: VerifierApp(),
    ),
  );
}

class VerifierApp extends StatelessWidget {
  const VerifierApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Passpro Verifier',
      theme: AppTheme.lightTheme,
      debugShowCheckedModeBanner: false,
      home: const SplashScreen(),
    );
  }
}

