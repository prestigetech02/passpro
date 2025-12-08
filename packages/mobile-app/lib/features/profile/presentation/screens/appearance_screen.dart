import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile_app/core/theme/app_theme.dart';
import 'package:mobile_app/core/providers/theme_provider.dart';

class AppearanceScreen extends ConsumerStatefulWidget {
  const AppearanceScreen({super.key});

  @override
  ConsumerState<AppearanceScreen> createState() => _AppearanceScreenState();
}

class _AppearanceScreenState extends ConsumerState<AppearanceScreen> {
  @override
  Widget build(BuildContext context) {
    final themeState = ref.watch(themeProvider);
    final themeNotifier = ref.read(themeProvider.notifier);

    return Scaffold(
      backgroundColor: const Color(0xFFFDFDFE),
      body: SafeArea(
        child: Column(
          children: [
            // Header
            Container(
              padding: const EdgeInsets.symmetric(
                horizontal: 24,
                vertical: 16,
              ),
              decoration: BoxDecoration(
                color: Theme.of(context).brightness == Brightness.dark
                    ? AppTheme.darkSurfaceColor
                    : const Color(0xFFFFE5D9),
                borderRadius: const BorderRadius.only(
                  bottomLeft: Radius.circular(24),
                  bottomRight: Radius.circular(24),
                ),
              ),
              child: Row(
                children: [
                  IconButton(
                    icon: const Icon(Icons.arrow_back),
                    color: Theme.of(context).brightness == Brightness.dark
                        ? AppTheme.darkTextPrimary
                        : AppTheme.textPrimary,
                    onPressed: () => Navigator.of(context).pop(),
                  ),
                  Expanded(
                    child: Text(
                      'Appearance',
                      style: Theme.of(context).brightness == Brightness.dark
                          ? AppTheme.heading3.copyWith(
                              color: AppTheme.darkTextPrimary,
                            )
                          : AppTheme.heading3.copyWith(
                              color: AppTheme.textPrimary,
                            ),
                    ),
                  ),
                ],
              ),
            ),
            // Content
            Expanded(
              child: SingleChildScrollView(
                padding: const EdgeInsets.all(24),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Theme',
                      style: Theme.of(context).brightness == Brightness.dark
                          ? AppTheme.bodySmall.copyWith(
                              color: AppTheme.darkTextSecondary,
                              fontWeight: FontWeight.w600,
                              fontSize: 13,
                              letterSpacing: 0.5,
                            )
                          : AppTheme.bodySmall.copyWith(
                              color: AppTheme.textSecondary,
                              fontWeight: FontWeight.w600,
                              fontSize: 13,
                              letterSpacing: 0.5,
                            ),
                    ),
                    const SizedBox(height: 12),
                    Container(
                      decoration: BoxDecoration(
                        color: Theme.of(context).brightness == Brightness.dark
                            ? AppTheme.darkSurfaceColor
                            : Colors.white,
                        borderRadius: BorderRadius.circular(16),
                      ),
                      child: Column(
                        children: [
                          _buildThemeOption(
                            context: context,
                            title: 'Light mode',
                            icon: Icons.light_mode_outlined,
                            isSelected: themeState.themeModeOption == ThemeModeOption.light,
                            onTap: () {
                              themeNotifier.setThemeMode(ThemeModeOption.light);
                            },
                          ),
                          Divider(
                            height: 1,
                            thickness: 1,
                            color: Theme.of(context).brightness == Brightness.dark
                                ? AppTheme.darkBorderColor
                                : AppTheme.borderColor,
                            indent: 72,
                          ),
                          _buildThemeOption(
                            context: context,
                            title: 'Dark mode',
                            icon: Icons.dark_mode_outlined,
                            isSelected: themeState.themeModeOption == ThemeModeOption.dark,
                            onTap: () {
                              themeNotifier.setThemeMode(ThemeModeOption.dark);
                            },
                          ),
                          Divider(
                            height: 1,
                            thickness: 1,
                            color: Theme.of(context).brightness == Brightness.dark
                                ? AppTheme.darkBorderColor
                                : AppTheme.borderColor,
                            indent: 72,
                          ),
                          _buildThemeOption(
                            context: context,
                            title: 'System default',
                            icon: Icons.brightness_auto_outlined,
                            isSelected: themeState.themeModeOption == ThemeModeOption.system,
                            onTap: () {
                              themeNotifier.setThemeMode(ThemeModeOption.system);
                            },
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 32),
                    // Information card
                    Container(
                      padding: const EdgeInsets.all(16),
                      decoration: BoxDecoration(
                        color: AppTheme.primaryColor.withOpacity(0.1),
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(
                          color: AppTheme.primaryColor.withOpacity(0.2),
                        ),
                      ),
                      child: Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Icon(
                            Icons.info_outline,
                            color: AppTheme.primaryColor,
                            size: 24,
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  'About themes',
                                  style: AppTheme.bodyLarge.copyWith(
                                    fontWeight: FontWeight.w600,
                                    color: Theme.of(context).brightness == Brightness.dark
                                        ? AppTheme.darkTextPrimary
                                        : AppTheme.textPrimary,
                                  ),
                                ),
                                const SizedBox(height: 4),
                                Text(
                                  'System default will follow your device\'s theme settings.',
                                  style: AppTheme.bodySmall.copyWith(
                                    color: Theme.of(context).brightness == Brightness.dark
                                        ? AppTheme.darkTextSecondary
                                        : AppTheme.textPrimary,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildThemeOption({
    required BuildContext context,
    required String title,
    required IconData icon,
    required bool isSelected,
    required VoidCallback onTap,
  }) {
    return InkWell(
      onTap: onTap,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 16),
        child: Row(
          children: [
            Icon(
              icon,
              color: Theme.of(context).brightness == Brightness.dark
                  ? AppTheme.darkTextPrimary
                  : AppTheme.textPrimary,
              size: 24,
            ),
            const SizedBox(width: 16),
            Expanded(
              child: Text(
                title,
                style: Theme.of(context).brightness == Brightness.dark
                    ? AppTheme.bodyLarge.copyWith(
                        color: AppTheme.darkTextPrimary,
                      )
                    : AppTheme.bodyLarge.copyWith(
                        color: AppTheme.textPrimary,
                      ),
              ),
            ),
            if (isSelected)
              Icon(
                Icons.check_circle,
                color: AppTheme.primaryColor,
                size: 24,
              )
            else
              Icon(
                Icons.radio_button_unchecked,
                color: Theme.of(context).brightness == Brightness.dark
                    ? AppTheme.darkTextSecondary
                    : AppTheme.textSecondary,
                size: 24,
              ),
          ],
        ),
      ),
    );
  }
}

