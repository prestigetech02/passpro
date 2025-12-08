import 'package:flutter/material.dart';
import 'package:mobile_app/core/theme/app_theme.dart';

class DownloadProgressDialog extends StatefulWidget {
  final double progress;
  final String? message;

  const DownloadProgressDialog({
    super.key,
    required this.progress,
    this.message,
  });

  @override
  State<DownloadProgressDialog> createState() => _DownloadProgressDialogState();
}

class _DownloadProgressDialogState extends State<DownloadProgressDialog> {
  @override
  Widget build(BuildContext context) {
    return Dialog(
      backgroundColor: Colors.transparent,
      elevation: 0,
      child: Container(
        padding: const EdgeInsets.all(24),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(16),
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(
              Icons.download,
              size: 48,
              color: AppTheme.primaryColor,
            ),
            const SizedBox(height: 16),
            Text(
              widget.message ?? 'Downloading Ticket PDF...',
              style: AppTheme.heading3.copyWith(
                color: AppTheme.textPrimary,
                fontWeight: FontWeight.w600,
              ),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 24),
            // Progress bar
            ClipRRect(
              borderRadius: BorderRadius.circular(8),
              child: LinearProgressIndicator(
                value: widget.progress / 100,
                minHeight: 8,
                backgroundColor: Colors.grey[200],
                valueColor: AlwaysStoppedAnimation<Color>(AppTheme.primaryColor),
              ),
            ),
            const SizedBox(height: 12),
            Text(
              '${widget.progress.toStringAsFixed(0)}%',
              style: AppTheme.bodyMedium.copyWith(
                color: AppTheme.textSecondary,
                fontWeight: FontWeight.w600,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class DownloadProgressDialogController {
  static BuildContext? _context;
  static double _currentProgress = 0.0;
  static String? _message;
  static StateSetter? _setState;

  static void show(BuildContext context, {String? message}) {
    _context = context;
    _currentProgress = 0.0;
    _message = message;
    showDialog(
      context: context,
      barrierDismissible: false,
      builder: (dialogContext) => StatefulBuilder(
        builder: (context, setState) {
          _setState = setState;
          return DownloadProgressDialog(
            progress: _currentProgress,
            message: _message,
          );
        },
      ),
    );
  }

  static void update(double progress, {String? message}) {
    if (_setState != null) {
      _currentProgress = progress;
      if (message != null) {
        _message = message;
      }
      _setState!(() {});
    }
  }

  static void dismiss() {
    if (_context != null && _context!.mounted) {
      Navigator.of(_context!, rootNavigator: true).pop();
      _context = null;
      _setState = null;
    }
  }
}

