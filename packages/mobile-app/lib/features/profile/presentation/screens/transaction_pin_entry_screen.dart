import 'package:flutter/material.dart';
import 'package:mobile_app/core/theme/app_theme.dart';
import 'package:mobile_app/core/services/transaction_pin_service.dart';
import 'package:mobile_app/shared/widgets/numeric_keypad.dart';
import 'package:mobile_app/shared/widgets/pin_input_indicator.dart';
import 'package:mobile_app/shared/widgets/minimal_toast.dart';
import 'package:mobile_app/shared/widgets/loading_overlay.dart';

class TransactionPinEntryScreen extends StatefulWidget {
  final String title;
  final String? subtitle;
  final Function(String)? onPinVerified;
  final Function()? onCancel;

  const TransactionPinEntryScreen({
    super.key,
    this.title = 'Enter Transaction PIN',
    this.subtitle,
    this.onPinVerified,
    this.onCancel,
  });

  @override
  State<TransactionPinEntryScreen> createState() => _TransactionPinEntryScreenState();
}

class _TransactionPinEntryScreenState extends State<TransactionPinEntryScreen> {
  final TransactionPinService _pinService = TransactionPinService();
  
  String _pin = '';
  bool _isLoading = false;
  bool _showError = false;
  int _attempts = 0;
  static const int _maxAttempts = 3;

  void _onNumberTap(String number) {
    if (_isLoading) return;

    setState(() {
      if (_pin.length < 4) {
        _pin += number;
        _showError = false;
        
        if (_pin.length == 4) {
          _verifyPin();
        }
      }
    });
  }

  void _onBackspaceTap() {
    if (_isLoading) return;

    setState(() {
      if (_pin.isNotEmpty) {
        _pin = _pin.substring(0, _pin.length - 1);
        _showError = false;
      }
    });
  }

  Future<void> _verifyPin() async {
    setState(() {
      _isLoading = true;
    });

    try {
      final isValid = await _pinService.verifyPin(_pin);
      
      if (isValid) {
        // PIN verified successfully
        if (widget.onPinVerified != null) {
          widget.onPinVerified!(_pin);
        }
        
        if (mounted) {
          Navigator.pop(context, true);
        }
      } else {
        _attempts++;
        
        if (_attempts >= _maxAttempts) {
          // Too many failed attempts
          MinimalToast.showError(
            context,
            message: 'Too many failed attempts. Please try again later.',
          );
          if (mounted) {
            Navigator.pop(context, false);
          }
        } else {
          // Wrong PIN
          setState(() {
            _pin = '';
            _showError = true;
            _isLoading = false;
          });
          
          MinimalToast.showError(
            context,
            message: 'Incorrect PIN. ${_maxAttempts - _attempts} attempt(s) remaining.',
          );
        }
      }
    } catch (e) {
      setState(() {
        _pin = '';
        _showError = true;
        _isLoading = false;
      });
      
      MinimalToast.showError(
        context,
        message: 'An error occurred. Please try again.',
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    return LoadingOverlay(
      isLoading: _isLoading,
      message: 'Verifying PIN...',
      child: Scaffold(
        backgroundColor: Colors.white,
        appBar: AppBar(
          backgroundColor: Colors.white,
          elevation: 0,
          leading: IconButton(
            icon: const Icon(Icons.arrow_back, color: AppTheme.textPrimary),
            onPressed: _isLoading
                ? null
                : () {
                    if (widget.onCancel != null) {
                      widget.onCancel!();
                    }
                    Navigator.pop(context, false);
                  },
          ),
          title: Text(
            widget.title,
            style: AppTheme.heading3.copyWith(
              color: AppTheme.textPrimary,
              fontWeight: FontWeight.bold,
            ),
          ),
        ),
        body: SafeArea(
          child: Column(
            children: [
            Expanded(
              child: SingleChildScrollView(
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    const SizedBox(height: 20),
                    // Icon
                    Container(
                      width: 80,
                      height: 80,
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        color: _showError
                            ? AppTheme.errorColor.withOpacity(0.1)
                            : AppTheme.primaryColor.withOpacity(0.1),
                      ),
                      child: Icon(
                        _showError ? Icons.lock_outline : Icons.lock_outline,
                        size: 40,
                        color: _showError ? AppTheme.errorColor : AppTheme.primaryColor,
                      ),
                    ),
                    const SizedBox(height: 24),
                    // Title
                    Text(
                      widget.title,
                      style: AppTheme.heading3.copyWith(
                        color: AppTheme.textPrimary,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                    const SizedBox(height: 8),
                    // Subtitle
                    if (widget.subtitle != null) ...[
                      Padding(
                        padding: const EdgeInsets.symmetric(horizontal: 48),
                        child: Text(
                          widget.subtitle!,
                          textAlign: TextAlign.center,
                          style: AppTheme.bodyMedium.copyWith(
                            color: AppTheme.textSecondary,
                          ),
                        ),
                      ),
                    ],
                    if (_showError) ...[
                      const SizedBox(height: 12),
                      Text(
                        'Incorrect PIN. Please try again.',
                        style: AppTheme.bodyMedium.copyWith(
                          color: AppTheme.errorColor,
                        ),
                      ),
                    ],
                    const SizedBox(height: 32),
                    // PIN Indicator
                    PinInputIndicator(
                      pinLength: 4,
                      enteredLength: _pin.length,
                      filledColor: _showError ? AppTheme.errorColor : null,
                    ),
                    const SizedBox(height: 20),
                  ],
                ),
              ),
            ),
            // Numeric Keypad
            NumericKeypad(
              onNumberTap: _onNumberTap,
              onBackspaceTap: _onBackspaceTap,
            ),
            const SizedBox(height: 16),
          ],
          ),
        ),
      ),
    );
  }
}

