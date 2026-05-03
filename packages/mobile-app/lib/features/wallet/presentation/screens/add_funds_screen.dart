import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile_app/core/theme/app_theme.dart';
import 'package:mobile_app/core/services/wallet_service.dart';
import 'package:mobile_app/core/providers/points_provider.dart';
import 'package:mobile_app/core/services/transaction_pin_service.dart';
import 'package:mobile_app/features/profile/presentation/screens/transaction_pin_setup_screen.dart';
import 'package:mobile_app/features/profile/presentation/screens/transaction_pin_entry_screen.dart';
import 'package:mobile_app/shared/widgets/minimal_toast.dart';
import 'package:mobile_app/features/payments/presentation/screens/payment_webview_screen.dart';
import 'package:mobile_app/features/payments/presentation/widgets/payment_gateway_bottom_sheet.dart';
import 'package:mobile_app/shared/widgets/app_text_field.dart';
import 'package:mobile_app/shared/utils/number_formatter.dart';
import 'package:intl/intl.dart';

class AddFundsScreen extends ConsumerStatefulWidget {
  const AddFundsScreen({super.key});

  @override
  ConsumerState<AddFundsScreen> createState() => _AddFundsScreenState();
}

class _AddFundsScreenState extends ConsumerState<AddFundsScreen> {
  final WalletService _walletService = WalletService();
  final TransactionPinService _pinService = TransactionPinService();
  final _formKey = GlobalKey<FormState>();
  final _amountController = TextEditingController();

  bool _isLoading = false;
  String? _authorizationUrl;
  String? _paymentReference;

  final List<double> _quickAmounts = [500, 1000, 2000, 5000, 10000, 20000];

  @override
  void dispose() {
    _amountController.dispose();
    super.dispose();
  }

  void _selectQuickAmount(double amount) {
    setState(() {
      _amountController.text = NumberFormat('#,##0').format(amount.toInt());
    });
  }

  String _formatAmount(double amount) {
    return NumberFormat('#,##0').format(amount);
  }

  Future<bool> _verifyTransactionPin() async {
    // Check if PIN is set
    final isPinSet = await _pinService.isPinSet();
    
    if (!isPinSet) {
      // Prompt user to set PIN
      final shouldSetPin = await showDialog<bool>(
        context: context,
        barrierDismissible: false,
        builder: (context) => AlertDialog(
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
          title: const Text('Transaction PIN Required'),
          content: const Text(
            'You need to set a transaction PIN to convert PassPoints to wallet balance. '
            'This PIN will be required for all future transactions.',
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(context, false),
              child: Text(
                'Cancel',
                style: TextStyle(color: AppTheme.textSecondary),
              ),
            ),
            ElevatedButton(
              onPressed: () => Navigator.pop(context, true),
              style: ElevatedButton.styleFrom(
                backgroundColor: AppTheme.primaryColor,
              ),
              child: const Text('Set PIN'),
            ),
          ],
        ),
      );

      if (shouldSetPin == true) {
        // Navigate to PIN setup screen
        final pinSet = await Navigator.push(
          context,
          MaterialPageRoute(
            builder: (context) => const TransactionPinSetupScreen(),
          ),
        );

        if (pinSet != true) {
          // User didn't complete PIN setup
          MinimalToast.showError(
            context,
            message: 'Transaction PIN is required to proceed',
          );
          return false;
        }
      } else {
        // User cancelled
        return false;
      }
    }

    // Verify PIN
    final pinVerified = await Navigator.push<bool>(
      context,
      MaterialPageRoute(
        builder: (context) => TransactionPinEntryScreen(
          title: 'Authorize Points Conversion',
          subtitle: 'Enter your transaction PIN to proceed',
        ),
      ),
    );

    return pinVerified == true;
  }

  void _showPaymentGatewayBottomSheet() {
    if (!_formKey.currentState!.validate()) return;

    final amount = parseFormattedNumber(_amountController.text.trim());
    if (amount < 50) {
      MinimalToast.showError(context, message: 'Minimum deposit is ₦50');
      return;
    }

    // Show payment gateway bottom sheet (hide wallet option since we're adding funds)
    PaymentGatewayBottomSheet.show(
      context: context,
      totalAmount: amount.toInt(),
      showWalletOption: false, // Hide wallet option when adding funds
      onGatewaySelected: (provider) {
        _initializePayment(provider);
      },
    );
  }

  Future<void> _initializePayment(String provider) async {
    setState(() {
      _isLoading = true;
    });

    try {
      final amount = double.parse(_amountController.text.trim());

      if (amount < 50) {
        MinimalToast.showError(context, message: 'Minimum deposit is ₦50');
        setState(() {
          _isLoading = false;
        });
        return;
      }

      // Handle PassPoints conversion
      if (provider == 'passpoints') {
        // Check and verify transaction PIN
        final pinVerified = await _verifyTransactionPin();
        if (!pinVerified) {
          setState(() {
            _isLoading = false;
          });
          return; // User cancelled or PIN verification failed
        }

        await _walletService.convertPointsToWallet(amount: amount);
        
        setState(() {
          _isLoading = false;
        });

        // Refresh points balance
        ref.read(pointsProvider.notifier).refreshPoints();

        MinimalToast.showSuccess(
          context,
          message: 'PassPoints converted to wallet balance successfully!',
        );
        Navigator.pop(context, true); // Return true to refresh balance
        return;
      }

      // Handle payment gateways (Paystack, Flutterwave)
      final result = await _walletService.initializeDeposit(
        amount: amount,
        provider: provider,
      );

      setState(() {
        _authorizationUrl = result['authorizationUrl'] as String?;
        _paymentReference = result['reference'] as String?;
        _isLoading = false;
      });

      if (_authorizationUrl != null) {
        _showPaymentWebView(provider);
      } else {
        MinimalToast.showError(context, message: 'Failed to initialize payment');
      }
    } catch (e) {
      setState(() {
        _isLoading = false;
      });
      MinimalToast.showError(
        context,
        message: 'Failed to initialize payment: ${e.toString().replaceAll('Exception: ', '')}',
      );
    }
  }

  Future<void> _showPaymentWebView(String provider) async {
    if (_authorizationUrl == null || _paymentReference == null) return;

    // Navigate to payment webview screen
    await Navigator.push(
      context,
      MaterialPageRoute(
        builder: (context) => PaymentWebViewScreen(
          paymentUrl: _authorizationUrl!,
          reference: _paymentReference,
          onPaymentSuccess: (reference) {
            _verifyPayment(provider);
          },
          onPaymentError: (error) {
            MinimalToast.showError(
              context,
              message: error ?? 'Payment failed or was cancelled',
            );
          },
        ),
      ),
    );
  }

  Future<void> _verifyPayment(String provider) async {
    if (_paymentReference == null) return;

    try {
      await _walletService.verifyDeposit(
        reference: _paymentReference!,
        provider: provider,
      );
      MinimalToast.showSuccess(context, message: 'Funds added to wallet successfully!');
      Navigator.pop(context, true); // Return true to refresh balance
    } catch (e) {
      MinimalToast.showError(
        context,
        message: 'Payment verification failed. Please check your wallet or contact support.',
      );
      Navigator.pop(context);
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
          'Add Funds',
          style: AppTheme.heading3.copyWith(
            color: AppTheme.textPrimary,
            fontWeight: FontWeight.bold,
          ),
        ),
      ),
      body: Form(
        key: _formKey,
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // Amount Input
              AppTextField(
                controller: _amountController,
                label: 'Amount (NGN)',
                hint: 'Enter amount (min: ₦50)',
                keyboardType: TextInputType.number,
                prefixIcon: const Icon(Icons.currency_exchange),
                inputFormatters: [
                  NumberFormatter(),
                ],
                validator: (value) {
                  if (value == null || value.trim().isEmpty) {
                    return 'Please enter amount';
                  }
                  final amount = parseFormattedNumber(value);
                  if (amount == 0 || amount < 50) {
                    return 'Minimum deposit is ₦50';
                  }
                  return null;
                },
              ),
              const SizedBox(height: 16),

              // Quick Amounts
              Text(
                'Quick Amounts',
                style: AppTheme.bodySmall.copyWith(
                  color: AppTheme.textSecondary,
                  fontWeight: FontWeight.w600,
                ),
              ),
              const SizedBox(height: 8),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: _quickAmounts.map((amount) {
                  return InkWell(
                    onTap: () => _selectQuickAmount(amount),
                    child: Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 16,
                        vertical: 10,
                      ),
                      decoration: BoxDecoration(
                        color: AppTheme.surfaceColor,
                        borderRadius: BorderRadius.circular(8),
                        border: Border.all(
                          color: AppTheme.borderColor.withOpacity(0.5),
                        ),
                      ),
                      child: Text(
                        '₦${_formatAmount(amount)}',
                        style: AppTheme.bodyMedium.copyWith(
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                  );
                }).toList(),
              ),
              const SizedBox(height: 32),

              // Add Funds Button
              SizedBox(
                width: double.infinity,
                child: ElevatedButton(
                  onPressed: _isLoading ? null : _showPaymentGatewayBottomSheet,
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppTheme.primaryColor,
                    padding: const EdgeInsets.symmetric(vertical: 16),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(12),
                    ),
                  ),
                  child: _isLoading
                      ? const SizedBox(
                          height: 20,
                          width: 20,
                          child: CircularProgressIndicator(
                            strokeWidth: 2,
                            valueColor: AlwaysStoppedAnimation<Color>(Colors.white),
                          ),
                        )
                      : const Text(
                          'Add Funds',
                          style: TextStyle(
                            color: Colors.white,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                ),
              ),
              const SizedBox(height: 16),
              Center(
                child: Text(
                  'Minimum deposit: ₦50',
                  style: AppTheme.bodySmall.copyWith(
                    color: AppTheme.textSecondary,
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

