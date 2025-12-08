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
      themeModeOption: ThemeModeOption.system,
      themeMode: ThemeMode.system,
    ),
  ) {
    _loadThemeMode();
  }

  Future<void> _loadThemeMode() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final savedMode = prefs.getString(_themeModeKey);
      
      ThemeModeOption modeOption;
      ThemeMode mode;
      
      if (savedMode == 'light') {
        modeOption = ThemeModeOption.light;
        mode = ThemeMode.light;
      } else if (savedMode == 'dark') {
        modeOption = ThemeModeOption.dark;
        mode = ThemeMode.dark;
      } else {
        modeOption = ThemeModeOption.system;
        mode = ThemeMode.system;
      }
      
      state = ThemeState(
        themeModeOption: modeOption,
        themeMode: mode,
      );
    } catch (e) {
      // If loading fails, use system default
      state = ThemeState(
        themeModeOption: ThemeModeOption.system,
        themeMode: ThemeMode.system,
      );
    }
  }

  Future<void> setThemeMode(ThemeModeOption modeOption) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      String modeString;
      ThemeMode mode;
      
      switch (modeOption) {
        case ThemeModeOption.light:
          modeString = 'light';
          mode = ThemeMode.light;
          break;
        case ThemeModeOption.dark:
          modeString = 'dark';
          mode = ThemeMode.dark;
          break;
        case ThemeModeOption.system:
          modeString = 'system';
          mode = ThemeMode.system;
          break;
      }
      
      await prefs.setString(_themeModeKey, modeString);
      
      state = ThemeState(
        themeModeOption: modeOption,
        themeMode: mode,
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

