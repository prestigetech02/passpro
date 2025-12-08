import 'package:flutter/material.dart';
import 'package:mobile_app/shared/widgets/widgets.dart';

/// Auth button wrapper - uses reusable AppPrimaryButton and AppSecondaryButton
class AuthButton extends StatelessWidget {
  final String text;
  final VoidCallback? onPressed;
  final bool isLoading;
  final bool isOutlined;

  const AuthButton({
    super.key,
    required this.text,
    this.onPressed,
    this.isLoading = false,
    this.isOutlined = false,
  });

  @override
  Widget build(BuildContext context) {
    if (isOutlined) {
      return AppSecondaryButton(
        text: text,
        onPressed: isLoading ? null : onPressed,
        isLoading: isLoading,
      );
    }

    return AppPrimaryButton(
      text: text,
      onPressed: isLoading ? null : onPressed,
      isLoading: isLoading,
    );
  }
}

