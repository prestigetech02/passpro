import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:mobile_app/core/theme/app_theme.dart';
import 'package:mobile_app/core/services/transaction_pin_service.dart';
import 'package:mobile_app/shared/widgets/numeric_keypad.dart';
import 'package:mobile_app/shared/widgets/pin_input_indicator.dart';
import 'package:mobile_app/shared/widgets/minimal_toast.dart';

class TransactionPinSetupScreen extends StatefulWidget {
  final bool isChangingPin;
  final Function()? onPinSet;

  const TransactionPinSetupScreen({
    super.key,
    this.isChangingPin = false,
    this.onPinSet,
  });

  @override
  State<TransactionPinSetupScreen> createState() => _TransactionPinSetupScreenState();
}

class _TransactionPinSetupScreenState extends State<TransactionPinSetupScreen> {
  final TransactionPinService _pinService = TransactionPinService();
  
  String _pin = '';
  String _confirmPin = '';
  bool _isSettingPin = true; // true = setting PIN, false = confirming PIN
  bool _isLoading = false;
  String? _oldPin; // For changing PIN

  @override
  void initState() {
    super.initState();
    // When changing PIN, start by verifying old PIN (so _isSettingPin stays true)
    // When creating new PIN, start by setting new PIN (so _isSettingPin is true)
    // Both cases should start with _isSettingPin = true
  }

  void _onNumberTap(String number) {
    if (_isLoading) return;

    setState(() {
      if (_isSettingPin) {
        if (_pin.length < 4) {
          _pin += number;
          if (_pin.length == 4) {
            // Move to confirmation after a short delay
            Future.delayed(const Duration(milliseconds: 300), () {
              if (mounted) {
                setState(() {
                  _isSettingPin = false;
                });
              }
            });
          }
        }
      } else {
        if (_confirmPin.length < 4) {
          _confirmPin += number;
          if (_confirmPin.length == 4) {
            // Validate and save
            _savePin();
          }
        }
      }
    });
  }

  void _onBackspaceTap() {
    if (_isLoading) return;

    setState(() {
      if (_isSettingPin) {
        if (_pin.isNotEmpty) {
          _pin = _pin.substring(0, _pin.length - 1);
        }
      } else {
        if (_confirmPin.isNotEmpty) {
          _confirmPin = _confirmPin.substring(0, _confirmPin.length - 1);
        } else {
          // Go back to setting PIN
          _isSettingPin = true;
        }
      }
    });
  }

  Future<void> _savePin() async {
    setState(() {
      _isLoading = true;
    });

    try {
      Map<String, dynamic> result;
      
      if (widget.isChangingPin && _oldPin == null) {
        // First verify old PIN
        final oldPinValid = await _pinService.verifyPin(_pin);
        if (!oldPinValid) {
          MinimalToast.showError(context, message: 'Current PIN is incorrect');
          setState(() {
            _pin = '';
            _confirmPin = '';
            _isSettingPin = true;
            _isLoading = false;
          });
          return;
        }
        // Store old PIN and proceed to set new PIN
        setState(() {
          _oldPin = _pin;
          _pin = '';
          _confirmPin = '';
          _isSettingPin = true;
          _isLoading = false;
        });
        return;
      }

      if (widget.isChangingPin && _oldPin != null) {
        // Changing PIN - verify old PIN and set new
        result = await _pinService.changePin(_oldPin!, _pin, _confirmPin);
      } else {
        // Setting new PIN
        result = await _pinService.setPin(_pin, _confirmPin);
      }

      if (result['success'] == true) {
        MinimalToast.showSuccess(
          context,
          message: widget.isChangingPin 
              ? 'Transaction PIN changed successfully' 
              : 'Transaction PIN set successfully',
        );
        
        if (widget.onPinSet != null) {
          widget.onPinSet!();
        }
        
        if (mounted) {
          Navigator.pop(context, true);
        }
      } else {
        MinimalToast.showError(
          context,
          message: result['error'] ?? 'Failed to set PIN',
        );
        setState(() {
          _pin = '';
          _confirmPin = '';
          _isSettingPin = true;
          if (widget.isChangingPin) {
            _oldPin = null;
          }
        });
      }
    } catch (e) {
      MinimalToast.showError(
        context,
        message: 'An error occurred: ${e.toString()}',
      );
      setState(() {
        _pin = '';
        _confirmPin = '';
        _isSettingPin = true;
        if (widget.isChangingPin) {
          _oldPin = null;
        }
      });
    } finally {
      if (mounted) {
        setState(() {
          _isLoading = false;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.white,
      appBar: AppBar(
        backgroundColor: Colors.white,
        elevation: 0,
        leading: IconButton(
          icon: const Icon(Icons.arrow_back, color: AppTheme.textPrimary),
          onPressed: () => Navigator.pop(context),
        ),
        title: Text(
          widget.isChangingPin ? 'Change Transaction PIN' : 'Set Transaction PIN',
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
                      width: 32,
                      height: 32,
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        color: AppTheme.primaryColor.withOpacity(0.1),
                      ),
                      child: Icon(
                        Icons.lock_outline,
                        size: 24,
                        color: AppTheme.primaryColor,
                      ),
                    ),
                    const SizedBox(height: 24),
                    // Title
                    Text(
                      widget.isChangingPin && _oldPin == null
                          ? 'Enter Current PIN'
                          : _isSettingPin
                              ? 'Enter New PIN'
                              : 'Confirm New PIN',
                      style: AppTheme.heading3.copyWith(
                        color: AppTheme.textPrimary,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                    const SizedBox(height: 12),
                    // Description
                    Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 48),
                      child: Text(
                        widget.isChangingPin && _oldPin == null
                            ? 'Please enter your current transaction PIN to continue'
                            : _isSettingPin
                                ? 'Enter a 4-digit PIN to secure your transactions'
                                : 'Re-enter the PIN to confirm',
                        textAlign: TextAlign.center,
                        style: AppTheme.bodyMedium.copyWith(
                          color: AppTheme.textSecondary,
                        ),
                      ),
                    ),
                    const SizedBox(height: 32),
                    // PIN Indicator
                    PinInputIndicator(
                      pinLength: 4,
                      enteredLength: _isSettingPin ? _pin.length : _confirmPin.length,
                    ),
                    if (_isLoading) ...[
                      const SizedBox(height: 24),
                      const CircularProgressIndicator(),
                    ],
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
    );
  }
}

