import 'package:flutter/services.dart';
import 'package:intl/intl.dart';

/// TextInputFormatter that formats numbers with comma separators as user types
class NumberFormatter extends TextInputFormatter {
  @override
  TextEditingValue formatEditUpdate(
    TextEditingValue oldValue,
    TextEditingValue newValue,
  ) {
    // Remove all non-digit characters
    final digitsOnly = newValue.text.replaceAll(RegExp(r'[^\d]'), '');
    
    // If empty, return empty
    if (digitsOnly.isEmpty) {
      return newValue.copyWith(
        text: '',
        selection: const TextSelection.collapsed(offset: 0),
      );
    }
    
    // Parse to number and format with commas
    final number = int.tryParse(digitsOnly);
    if (number == null) {
      return oldValue;
    }
    
    final formatted = NumberFormat('#,##0').format(number);
    
    // Calculate new cursor position
    final oldLength = oldValue.text.length;
    final newLength = formatted.length;
    final oldSelectionOffset = oldValue.selection.baseOffset;
    
    // Adjust cursor position based on how many commas were added/removed
    int newOffset;
    if (oldSelectionOffset == oldLength) {
      // Cursor was at the end
      newOffset = newLength;
    } else {
      // Try to maintain relative position
      final oldTextBeforeCursor = oldValue.text.substring(0, oldSelectionOffset);
      final oldDigitsBeforeCursor = oldTextBeforeCursor.replaceAll(RegExp(r'[^\d]'), '');
      final newTextBeforeCursor = formatted.substring(0, formatted.length);
      final newDigitsBeforeCursor = newTextBeforeCursor.replaceAll(RegExp(r'[^\d]'), '');
      
      if (newDigitsBeforeCursor.length >= oldDigitsBeforeCursor.length) {
        // Find position in new text where we have the same number of digits before cursor
        int digitCount = 0;
        newOffset = 0;
        for (int i = 0; i < formatted.length && digitCount < oldDigitsBeforeCursor.length; i++) {
          if (RegExp(r'\d').hasMatch(formatted[i])) {
            digitCount++;
          }
          newOffset = i + 1;
        }
      } else {
        newOffset = oldSelectionOffset;
      }
    }
    
    return TextEditingValue(
      text: formatted,
      selection: TextSelection.collapsed(offset: newOffset.clamp(0, formatted.length)),
    );
  }
}

/// Helper to parse a formatted number string (removes commas) to a double
double parseFormattedNumber(String formattedValue) {
  final digitsOnly = formattedValue.replaceAll(RegExp(r'[^\d]'), '');
  return double.tryParse(digitsOnly) ?? 0.0;
}

