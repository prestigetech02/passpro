import 'package:flutter/material.dart';
import 'package:mobile_app/core/theme/app_theme.dart';

class MinimalToast {
  /// Show a minimal toast message
  static void show(
    BuildContext context, {
    required String message,
    Duration duration = const Duration(seconds: 2),
    Color? backgroundColor,
    Color? textColor,
    ToastPosition position = ToastPosition.bottom,
  }) {
    final overlay = Overlay.of(context);
    OverlayEntry? overlayEntry;

    final safeArea = MediaQuery.of(context).padding;

    // Calculate position based on preference
    double? top;
    double? bottom;
    double? left;
    double? right;

    if (position == ToastPosition.topRight) {
      top = safeArea.top + 16;
      right = 16;
      left = null;
      bottom = null;
    } else {
      // Default bottom position
      top = null;
      bottom = safeArea.bottom + 50;
      left = 20;
      right = 20;
    }

    overlayEntry = OverlayEntry(
      builder: (context) => Positioned(
        top: top,
        bottom: bottom,
        left: left,
        right: right,
        child: Material(
          color: Colors.transparent,
          child: FadeTransition(
            opacity: Tween<double>(begin: 0.0, end: 1.0).animate(
              CurvedAnimation(
                parent: AnimationController(
                  vsync: Navigator.of(context),
                  duration: const Duration(milliseconds: 300),
                )..forward(),
                curve: Curves.easeOut,
              ),
            ),
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 16.0, vertical: 10.0),
              decoration: BoxDecoration(
                color: backgroundColor ?? Colors.black.withOpacity(0.85),
                borderRadius: BorderRadius.circular(10.0),
                boxShadow: [
                  BoxShadow(
                    color: Colors.black.withOpacity(0.2),
                    blurRadius: 8,
                    offset: const Offset(0, 4),
                  ),
                ],
              ),
              child: Text(
                message,
                textAlign: TextAlign.center,
                style: AppTheme.bodySmall.copyWith(
                  color: textColor ?? Colors.white,
                  fontSize: 12,
                ),
              ),
            ),
          ),
        ),
      ),
    );

    overlay.insert(overlayEntry);

    Future.delayed(duration, () {
      if (overlayEntry != null && overlayEntry.mounted) {
        overlayEntry.remove();
      }
    });
  }

  /// Show success toast
  static void showSuccess(
    BuildContext context, {
    required String message,
    Duration duration = const Duration(seconds: 2),
    ToastPosition position = ToastPosition.bottom,
  }) {
    show(
      context,
      message: message,
      duration: duration,
      backgroundColor: Colors.black87,
      textColor: Colors.white,
      position: position,
    );
  }

  /// Show error toast
  static void showError(
    BuildContext context, {
    required String message,
    Duration duration = const Duration(seconds: 2),
    ToastPosition position = ToastPosition.bottom,
  }) {
    show(
      context,
      message: message,
      duration: duration,
      backgroundColor: Colors.black87,
      textColor: Colors.white,
      position: position,
    );
  }
}

enum ToastPosition {
  bottom,
  topRight,
}

