import 'package:flutter/material.dart';
import 'package:mobile_app/core/theme/app_theme.dart';

class PinInputIndicator extends StatelessWidget {
  final int pinLength;
  final int enteredLength;
  final Color? filledColor;
  final Color? emptyColor;

  const PinInputIndicator({
    super.key,
    required this.pinLength,
    required this.enteredLength,
    this.filledColor,
    this.emptyColor,
  });

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.center,
      children: List.generate(
        pinLength,
        (index) => Container(
          margin: const EdgeInsets.symmetric(horizontal: 8),
          width: 16,
          height: 16,
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            color: index < enteredLength
                ? (filledColor ?? AppTheme.primaryColor)
                : (emptyColor ?? AppTheme.borderColor),
            border: index < enteredLength
                ? null
                : Border.all(
                    color: emptyColor ?? AppTheme.borderColor,
                    width: 2,
                  ),
          ),
        ),
      ),
    );
  }
}

