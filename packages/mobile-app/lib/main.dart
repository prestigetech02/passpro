import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:mobile_app/core/theme/app_theme.dart';
import 'package:mobile_app/core/providers/theme_provider.dart';
import 'package:mobile_app/core/services/fcm_service.dart';
import 'package:mobile_app/features/onboarding/presentation/screens/splash_screen.dart';
import 'package:mobile_app/features/auth/presentation/screens/login_screen.dart';
import 'package:mobile_app/features/navigation/presentation/screens/main_navigation_screen.dart';

void main() async {
  debugPrint('🚀 main() called - starting app initialization');
  WidgetsFlutterBinding.ensureInitialized();
  debugPrint('🚀 WidgetsFlutterBinding initialized');
  
  // Initialize Firebase (non-blocking)
  Firebase.initializeApp().then((_) {
    debugPrint('✅ Firebase initialized');
    
    // Initialize FCM in background (don't block app startup)
    FCMService().initialize().catchError((e) {
      debugPrint('❌ FCM initialization error: $e');
    });
  }).catchError((e) {
    debugPrint('❌ Firebase initialization error: $e');
  });
  
  // Start app immediately, don't wait for Firebase/FCM
  debugPrint('🚀 Calling runApp()');
  runApp(
    const ProviderScope(
      child: MyApp(),
    ),
  );
  debugPrint('🚀 runApp() completed');
}

class MyApp extends ConsumerWidget {
  const MyApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    debugPrint('🚀 MyApp.build() called');
    // Safely access theme provider with fallback
    ThemeMode currentThemeMode;
    try {
      final themeState = ref.watch(themeProvider);
      currentThemeMode = themeState.themeMode;
      debugPrint('🚀 Theme mode: $currentThemeMode');
    } catch (e) {
      // Fallback to system theme if provider fails
      debugPrint('Theme provider error: $e');
      currentThemeMode = ThemeMode.system;
    }
    
    debugPrint('🚀 Creating MaterialApp with SplashScreen as home');
    return MaterialApp(
      title: 'Passpro',
      debugShowCheckedModeBanner: false,
      theme: AppTheme.lightTheme,
      darkTheme: AppTheme.darkTheme,
      themeMode: currentThemeMode,
      home: const SplashScreen(),
      routes: {
        '/home': (context) => const MainNavigationScreen(),
        '/login': (context) => const LoginScreen(),
      },
    );
  }
}
