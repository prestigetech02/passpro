import 'package:flutter/material.dart';
import 'package:mobile_app/core/theme/app_theme.dart';

class NumericKeypad extends StatelessWidget {
  final Function(String) onNumberTap;
  final VoidCallback? onBackspaceTap;
  final bool showBackspace;

  const NumericKeypad({
    super.key,
    required this.onNumberTap,
    this.onBackspaceTap,
    this.showBackspace = true,
  });

  @override
  Widget build(BuildContext context) {
    final screenWidth = MediaQuery.of(context).size.width;
    final isSmallScreen = screenWidth < 360;
    
    // Responsive key size based on screen width
    final keySize = isSmallScreen ? 60.0 : 70.0;
    final rowSpacing = isSmallScreen ? 8.0 : 12.0;
    final horizontalPadding = isSmallScreen ? 16.0 : 24.0;
    
    return Container(
      padding: EdgeInsets.symmetric(horizontal: horizontalPadding, vertical: 12),
      child: Column(
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              _buildKey('1', onNumberTap, keySize),
              _buildKey('2', onNumberTap, keySize),
              _buildKey('3', onNumberTap, keySize),
            ],
          ),
          SizedBox(height: rowSpacing),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              _buildKey('4', onNumberTap, keySize),
              _buildKey('5', onNumberTap, keySize),
              _buildKey('6', onNumberTap, keySize),
            ],
          ),
          SizedBox(height: rowSpacing),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              _buildKey('7', onNumberTap, keySize),
              _buildKey('8', onNumberTap, keySize),
              _buildKey('9', onNumberTap, keySize),
            ],
          ),
          SizedBox(height: rowSpacing),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              SizedBox(width: keySize, height: keySize), // Spacer
              _buildKey('0', onNumberTap, keySize),
              _buildBackspaceKey(keySize),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildKey(String number, Function(String) onTap, double keySize) {
    final fontSize = keySize * 0.4; // Responsive font size
    
    return InkWell(
      onTap: () => onTap(number),
      borderRadius: BorderRadius.circular(keySize / 2),
      child: Container(
        width: keySize,
        height: keySize,
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          color: Colors.transparent,
        ),
        child: Center(
          child: Text(
            number,
            style: AppTheme.heading2.copyWith(
              fontSize: fontSize,
              fontWeight: FontWeight.w600,
              color: AppTheme.textPrimary,
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildBackspaceKey(double keySize) {
    if (!showBackspace) {
      return SizedBox(width: keySize, height: keySize);
    }

    final iconSize = keySize * 0.35; // Responsive icon size

    return InkWell(
      onTap: onBackspaceTap,
      borderRadius: BorderRadius.circular(keySize / 2),
      child: Container(
        width: keySize,
        height: keySize,
        decoration: const BoxDecoration(
          shape: BoxShape.circle,
          color: Colors.transparent,
        ),
        child: Icon(
          Icons.backspace_outlined,
          size: iconSize,
          color: AppTheme.textSecondary,
        ),
      ),
    );
  }
}

