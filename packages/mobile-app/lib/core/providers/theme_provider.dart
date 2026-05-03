import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';

enum ThemeModeOption {
  light,
  dark,
  system,
}

class ThemeState {
  final ThemeModeOption themeModeOption;
  final ThemeMode themeMode;

  ThemeState({
    required this.themeModeOption,
    required this.themeMode,
  });

  ThemeState copyWith({
    ThemeModeOption? themeModeOption,
    ThemeMode? themeMode,
  }) {
    return ThemeState(
      themeModeOption: themeModeOption ?? this.themeModeOption,
      themeMode: themeMode ?? this.themeMode,
    );
  }
}

class ThemeNotifier extends StateNotifier<ThemeState> {
  static const String _themeModeKey = 'theme_mode';
  
  ThemeNotifier() : super(
    ThemeState(
      themeModeOption: ThemeModeOption.light,
      themeMode: ThemeMode.light,
    ),
  ) {
    // Force light mode - dark mode disabled
    _forceLightMode();
  }

  Future<void> _forceLightMode() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      // Save light mode preference
      await prefs.setString(_themeModeKey, 'light');
      
      // Always use light mode
      state = ThemeState(
        themeModeOption: ThemeModeOption.light,
        themeMode: ThemeMode.light,
      );
    } catch (e) {
      // If loading fails, use light mode as default
      state = ThemeState(
        themeModeOption: ThemeModeOption.light,
        themeMode: ThemeMode.light,
      );
    }
  }

  Future<void> setThemeMode(ThemeModeOption modeOption) async {
    // Dark mode and system defaults are disabled - always force light mode
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(_themeModeKey, 'light');
      
      // Always use light mode regardless of requested mode
      state = ThemeState(
        themeModeOption: ThemeModeOption.light,
        themeMode: ThemeMode.light,
      );
    } catch (e) {
      // Handle error silently or show a message
      debugPrint('Error saving theme mode: $e');
    }
  }

  String getThemeModeDisplayName(ThemeModeOption option) {
    switch (option) {
      case ThemeModeOption.light:
        return 'Light mode';
      case ThemeModeOption.dark:
        return 'Dark mode';
      case ThemeModeOption.system:
        return 'System default';
    }
  }
}

final themeProvider = StateNotifierProvider<ThemeNotifier, ThemeState>((ref) {
  return ThemeNotifier();
});

