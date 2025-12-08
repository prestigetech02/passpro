import 'package:flutter/material.dart';
import 'package:mobile_app/core/theme/app_theme.dart';

class TermsCheckbox extends StatelessWidget {
  final bool value;
  final ValueChanged<bool>? onChanged;

  const TermsCheckbox({
    super.key,
    required this.value,
    this.onChanged,
  });

  @override
  Widget build(BuildContext context) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        SizedBox(
          width: 20,
          height: 20,
          child: Checkbox(
            value: value,
            onChanged: onChanged != null
                ? (bool? newValue) {
                    if (newValue != null) {
                      onChanged!(newValue);
                    }
                  }
                : null,
            activeColor: AppTheme.primaryColor,
            side: BorderSide(
              color: AppTheme.primaryColor,
              width: 1.5,
            ),
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(4),
            ),
          ),
        ),
        const SizedBox(width: 8),
        Expanded(
          child: Text(
            'By creating an account, you agree to our terms and conditions',
            style: AppTheme.bodyMedium.copyWith(
              color: AppTheme.textPrimary,
            ),
          ),
        ),
      ],
    );
  }
}

