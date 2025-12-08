import 'package:flutter/material.dart';
import 'package:mobile_app/core/theme/app_theme.dart';

class AppSearchBar extends StatelessWidget {
  final String hint;
  final VoidCallback? onTap;
  final VoidCallback? onFilterTap;
  final TextEditingController? controller;
  final ValueChanged<String>? onChanged;

  const AppSearchBar({
    super.key,
    this.hint = 'Search event',
    this.onTap,
    this.onFilterTap,
    this.controller,
    this.onChanged,
  });

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Expanded(
          child: InkWell(
            onTap: onTap,
            borderRadius: BorderRadius.circular(30),
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(30), // Very round corners (oval shape)
              ),
              child: Row(
                children: [
                  Expanded(
                    child: controller != null
                        ? TextField(
                            controller: controller,
                            onChanged: onChanged,
                            style: AppTheme.bodyMedium,
                            decoration: InputDecoration(
                              hintText: hint,
                              border: InputBorder.none,
                              hintStyle: AppTheme.bodyMedium.copyWith(
                                color: AppTheme.textSecondary,
                              ),
                              contentPadding: EdgeInsets.zero,
                            ),
                          )
                        : Text(
                            hint,
                            style: AppTheme.bodyMedium.copyWith(
                              color: AppTheme.textSecondary,
                            ),
                          ),
                  ),
                  Icon(
                    Icons.search,
                    color: AppTheme.textSecondary,
                    size: 20,
                  ),
                ],
              ),
            ),
          ),
        ),
        if (onFilterTap != null) ...[
          const SizedBox(width: 12),
          Material(
            color: Colors.transparent,
            child: InkWell(
              onTap: onFilterTap,
              borderRadius: BorderRadius.circular(24),
              child: Container(
                width: 48,
                height: 48,
                decoration: BoxDecoration(
                  color: AppTheme.primaryColor, // Orange circular background
                  shape: BoxShape.circle, // Perfect circle
                ),
                child: Icon(
                  Icons.tune, // Filter icon (three horizontal lines)
                  color: Colors.white,
                  size: 24,
                ),
              ),
            ),
          ),
        ],
      ],
    );
  }
}

