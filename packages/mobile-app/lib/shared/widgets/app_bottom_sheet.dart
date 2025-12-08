import 'package:flutter/material.dart';
import 'package:mobile_app/core/theme/app_theme.dart';

/// Reusable bottom sheet wrapper component
/// Use this to wrap custom content in a consistent bottom sheet UI
class AppBottomSheet extends StatelessWidget {
  final Widget child;
  final String? title;
  final double? titleFontSize;
  final bool showDragHandle;
  final double? initialChildSize;
  final double? minChildSize;
  final double? maxChildSize;
  final bool isScrollable;
  final EdgeInsets? padding;

  const AppBottomSheet({
    super.key,
    required this.child,
    this.title,
    this.titleFontSize,
    this.showDragHandle = true,
    this.initialChildSize = 0.9,
    this.minChildSize = 0.5,
    this.maxChildSize = 0.95,
    this.isScrollable = true,
    this.padding,
  });

  static void show({
    required BuildContext context,
    required Widget child,
    String? title,
    double? titleFontSize,
    bool showDragHandle = true,
    double? initialChildSize,
    double? minChildSize,
    double? maxChildSize,
    bool isScrollable = true,
    EdgeInsets? padding,
    bool isDismissible = true,
    bool enableDrag = true,
  }) {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      isDismissible: isDismissible,
      enableDrag: enableDrag,
      builder: (context) => AppBottomSheet(
        title: title,
        titleFontSize: titleFontSize,
        showDragHandle: showDragHandle,
        initialChildSize: initialChildSize,
        minChildSize: minChildSize,
        maxChildSize: maxChildSize,
        isScrollable: isScrollable,
        padding: padding,
        child: child,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final content = Container(
      decoration: const BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.only(
          topLeft: Radius.circular(24),
          topRight: Radius.circular(24),
        ),
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (showDragHandle)
            Center(
              child: Container(
                width: 40,
                height: 4,
                margin: const EdgeInsets.only(top: 12, bottom: 8),
                decoration: BoxDecoration(
                  color: Colors.grey[300],
                  borderRadius: BorderRadius.circular(2),
                ),
              ),
            ),
          if (title != null) ...[
            Padding(
              padding: const EdgeInsets.fromLTRB(24, 16, 24, 4),
              child: Row(
                children: [
                  Expanded(
                    child: Text(
                      title!,
                      style: AppTheme.heading2.copyWith(
                        fontSize: titleFontSize ?? AppTheme.heading2.fontSize,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                  ),
                  IconButton(
                    icon: const Icon(Icons.close),
                    onPressed: () => Navigator.pop(context),
                  ),
                ],
              ),
            ),
          ],
          Flexible(
            child: Padding(
              padding: padding ?? const EdgeInsets.all(24),
              child: child,
            ),
          ),
          SizedBox(height: MediaQuery.of(context).viewInsets.bottom),
        ],
      ),
    );

    if (isScrollable && (initialChildSize != null || minChildSize != null || maxChildSize != null)) {
      return DraggableScrollableSheet(
        initialChildSize: initialChildSize ?? 0.9,
        minChildSize: minChildSize ?? 0.5,
        maxChildSize: maxChildSize ?? 0.95,
        builder: (context, scrollController) {
          return SingleChildScrollView(
            controller: scrollController,
            child: content,
          );
        },
      );
    }

    return content;
  }
}

