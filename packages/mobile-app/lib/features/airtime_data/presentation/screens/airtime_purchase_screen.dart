import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile_app/core/theme/app_theme.dart';
import 'package:mobile_app/core/services/airtime_data_service.dart';
import 'package:mobile_app/core/services/wallet_service.dart';
import 'package:mobile_app/core/providers/user_provider.dart';
import 'package:mobile_app/shared/widgets/minimal_toast.dart';
import 'package:mobile_app/shared/utils/number_formatter.dart';
import 'package:mobile_app/core/services/transaction_pin_service.dart';
import 'package:mobile_app/features/profile/presentation/screens/transaction_pin_setup_screen.dart';
import 'package:mobile_app/features/profile/presentation/screens/transaction_pin_entry_screen.dart';
import 'package:intl/intl.dart';

class AirtimePurchaseScreen extends ConsumerStatefulWidget {
  const AirtimePurchaseScreen({super.key});

  @override
  ConsumerState<AirtimePurchaseScreen> createState() => _AirtimePurchaseScreenState();
}

class _AirtimePurchaseScreenState extends ConsumerState<AirtimePurchaseScreen> {
  final AirtimeDataService _service = AirtimeDataService();
  final WalletService _walletService = WalletService();
  final TransactionPinService _pinService = TransactionPinService();
  final _formKey = GlobalKey<FormState>();
  final _phoneController = TextEditingController();
  final _amountController = TextEditingController();

  List<Map<String, dynamic>> _networks = [];
  String? _selectedNetwork;
  bool _isLoading = false;
  bool _isLoadingNetworks = true;
  bool _isLoadingBalance = false;
  
  double _walletBalance = 0.0;
  String _paymentMethod = 'wallet'; // Only wallet payment allowed

  final List<double> _quickAmounts = [100, 200, 500, 1000, 2000, 5000];

  @override
  void initState() {
    super.initState();
    _loadNetworks();
    _loadUserPhone();
    _loadWalletBalance();
  }
  
  Future<void> _loadWalletBalance() async {
    setState(() {
      _isLoadingBalance = true;
    });
    try {
      final balanceData = await _walletService.getBalance();
      setState(() {
        _walletBalance = (balanceData['balance'] as num?)?.toDouble() ?? 0.0;
        _isLoadingBalance = false;
      });
    } catch (e) {
      setState(() {
        _isLoadingBalance = false;
      });
      // Silently fail - wallet balance is not critical for purchase flow
    }
  }
  
  // Payment method is always wallet - no need for selection

  Future<void> _loadNetworks() async {
    try {
      final networks = await _service.getNetworks();
      setState(() {
        _networks = networks;
        _isLoadingNetworks = false;
        if (networks.isNotEmpty) {
          _selectedNetwork = networks[0]['code'] as String;
        }
      });
    } catch (e) {
      setState(() {
        _isLoadingNetworks = false;
      });
      if (mounted) {
        MinimalToast.showError(context, message: 'Failed to load networks');
      }
    }
  }

  void _loadUserPhone() {
    final userState = ref.read(userProvider);
    final phone = userState.user?['phone'] as String?;
    if (phone != null && phone.isNotEmpty) {
      _phoneController.text = phone;
    }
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
            'You need to set a transaction PIN to authorize airtime purchases. '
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
          title: 'Authorize Airtime Purchase',
          subtitle: 'Enter your transaction PIN to proceed',
        ),
      ),
    );

    return pinVerified == true;
  }

  Future<void> _purchaseAirtime() async {
    if (!_formKey.currentState!.validate()) return;
    if (_selectedNetwork == null) {
      MinimalToast.showError(context, message: 'Please select a network');
      return;
    }

    setState(() {
      _isLoading = true;
    });

    try {
      final amount = parseFormattedNumber(_amountController.text.trim());

      if (amount < 50) {
        MinimalToast.showError(context, message: 'Minimum recharge amount is 50 NGN');
        setState(() {
          _isLoading = false;
        });
        return;
      }

      // Check if wallet balance is insufficient
      if (_walletBalance < amount) {
        MinimalToast.showError(context, message: 'Insufficient wallet balance. Please top up your wallet to continue.');
        setState(() {
          _isLoading = false;
        });
        return;
      }

      // Check and verify transaction PIN
      final pinVerified = await _verifyTransactionPin();
      if (!pinVerified) {
        setState(() {
          _isLoading = false;
        });
        return; // User cancelled or PIN verification failed
      }

      final result = await _service.purchaseAirtime(
        phoneNumber: _phoneController.text.trim(),
        amount: amount,
        network: _selectedNetwork!,
        paymentMethod: _paymentMethod,
      );

      if (mounted) {
        MinimalToast.showSuccess(context, message: 'Airtime recharge successful!');
        _amountController.clear();
        _loadWalletBalance(); // Refresh wallet balance after purchase
        _showSuccessDialog(result);
      }
    } catch (e) {
      if (mounted) {
        MinimalToast.showError(
          context,
          message: 'Failed to recharge airtime: ${e.toString().replaceAll('Exception: ', '')}',
        );
      }
    } finally {
      if (mounted) {
        setState(() {
          _isLoading = false;
        });
      }
    }
  }

  void _showSuccessDialog(Map<String, dynamic> result) {
    showDialog(
      context: context,
      builder: (context) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
        title: Row(
          children: [
            Icon(Icons.check_circle, color: Colors.green, size: 28),
            const SizedBox(width: 12),
            const Text('Success'),
          ],
        ),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'Airtime recharge successful!',
              style: AppTheme.bodyLarge,
            ),
            if (result['transactionId'] != null) ...[
              const SizedBox(height: 12),
              Text(
                'Transaction ID: ${result['transactionId']}',
                style: AppTheme.bodySmall.copyWith(
                  color: AppTheme.textSecondary,
                ),
              ),
            ],
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: const Text('OK'),
          ),
        ],
      ),
    );
  }

  @override
  void dispose() {
    _phoneController.dispose();
    _amountController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return SingleChildScrollView(
      padding: const EdgeInsets.all(16),
      child: Form(
        key: _formKey,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // Network Selection
            Text(
              'Select Network',
              style: AppTheme.bodyLarge.copyWith(
                fontWeight: FontWeight.w600,
                color: AppTheme.textPrimary,
              ),
            ),
            const SizedBox(height: 8),
            _isLoadingNetworks
                ? const Center(child: CircularProgressIndicator())
                : DropdownButtonFormField<String>(
                    value: _selectedNetwork,
                    decoration: InputDecoration(
                      hintText: 'Choose network',
                      border: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(8),
                        borderSide: BorderSide.none,
                      ),
                      enabledBorder: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(8),
                        borderSide: BorderSide.none,
                      ),
                      focusedBorder: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(8),
                        borderSide: BorderSide.none,
                      ),
                      errorBorder: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(8),
                        borderSide: BorderSide.none,
                      ),
                      focusedErrorBorder: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(8),
                        borderSide: BorderSide.none,
                      ),
                      filled: true,
                      fillColor: AppTheme.surfaceColor,
                      contentPadding: const EdgeInsets.symmetric(
                        horizontal: 16,
                        vertical: 16,
                      ),
                    ),
                    isExpanded: false,
                    isDense: true,
                    menuMaxHeight: 300,
                    dropdownColor: AppTheme.surfaceColor,
                    borderRadius: BorderRadius.circular(8),
                    elevation: 0,
                    style: AppTheme.bodyMedium,
                    icon: Icon(
                      Icons.keyboard_arrow_down_rounded,
                      color: AppTheme.textSecondary,
                      size: 24,
                    ),
                    iconEnabledColor: AppTheme.textSecondary,
                    iconDisabledColor: AppTheme.textSecondary.withOpacity(0.3),
                    items: _networks.map((network) {
                      return DropdownMenuItem<String>(
                        value: network['code'] as String,
                        child: Row(
                          children: [
                            Container(
                              width: 40,
                              height: 40,
                              decoration: BoxDecoration(
                                color: AppTheme.primaryColor.withOpacity(0.1),
                                borderRadius: BorderRadius.circular(8),
                              ),
                              child: Icon(
                                Icons.phone_android,
                                color: AppTheme.primaryColor,
                                size: 20,
                              ),
                            ),
                            const SizedBox(width: 12),
                            Text(
                              network['name'] as String? ?? network['code'] as String,
                              style: AppTheme.bodyMedium,
                            ),
                          ],
                        ),
                      );
                    }).toList(),
                    onChanged: (value) {
                      setState(() {
                        _selectedNetwork = value;
                      });
                    },
                    validator: (value) {
                      if (value == null) {
                        return 'Please select a network';
                      }
                      return null;
                    },
                  ),
            const SizedBox(height: 24),

            // Phone Number
            Text(
              'Phone Number',
              style: AppTheme.bodyLarge.copyWith(
                fontWeight: FontWeight.w600,
                color: AppTheme.textPrimary,
              ),
            ),
            const SizedBox(height: 8),
            TextFormField(
              controller: _phoneController,
              keyboardType: TextInputType.phone,
              inputFormatters: [
                FilteringTextInputFormatter.digitsOnly,
                LengthLimitingTextInputFormatter(11),
              ],
              decoration: InputDecoration(
                hintText: '08012345678',
                prefixIcon: const Icon(Icons.phone),
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(8),
                  borderSide: BorderSide.none,
                ),
                enabledBorder: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(8),
                  borderSide: BorderSide.none,
                ),
                focusedBorder: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(8),
                  borderSide: BorderSide.none,
                ),
                errorBorder: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(8),
                  borderSide: BorderSide.none,
                ),
                focusedErrorBorder: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(8),
                  borderSide: BorderSide.none,
                ),
                filled: true,
                fillColor: AppTheme.surfaceColor,
              ),
              validator: (value) {
                if (value == null || value.trim().isEmpty) {
                  return 'Please enter phone number';
                }
                if (value.length < 10 || value.length > 11) {
                  return 'Invalid phone number';
                }
                return null;
              },
            ),
            const SizedBox(height: 24),

            // Amount
            Text(
              'Amount (NGN)',
              style: AppTheme.bodyLarge.copyWith(
                fontWeight: FontWeight.w600,
                color: AppTheme.textPrimary,
              ),
            ),
            const SizedBox(height: 8),
            TextFormField(
              controller: _amountController,
              keyboardType: TextInputType.number,
              inputFormatters: [
                NumberFormatter(),
              ],
              decoration: InputDecoration(
                hintText: 'Enter amount (min: 50 NGN)',
                prefixIcon: const Icon(Icons.currency_exchange),
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(8),
                  borderSide: BorderSide.none,
                ),
                enabledBorder: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(8),
                  borderSide: BorderSide.none,
                ),
                focusedBorder: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(8),
                  borderSide: BorderSide.none,
                ),
                errorBorder: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(8),
                  borderSide: BorderSide.none,
                ),
                focusedErrorBorder: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(8),
                  borderSide: BorderSide.none,
                ),
                filled: true,
                fillColor: AppTheme.surfaceColor,
              ),
              validator: (value) {
                if (value == null || value.trim().isEmpty) {
                  return 'Please enter amount';
                }
                final amount = parseFormattedNumber(value);
                if (amount == 0 || amount < 50) {
                  return 'Minimum amount is 50 NGN';
                }
                return null;
              },
              onChanged: (value) {
                // Trigger rebuild to update balance status message
                setState(() {});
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
            const SizedBox(height: 24),

            // Wallet Balance Display
            Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: AppTheme.surfaceColor,
                borderRadius: BorderRadius.circular(12),
                border: Border.all(
                  color: AppTheme.borderColor.withOpacity(0.5),
                ),
              ),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Row(
                    children: [
                      Icon(
                        Icons.account_balance_wallet,
                        color: AppTheme.primaryColor,
                        size: 24,
                      ),
                      const SizedBox(width: 12),
                      Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'Wallet Balance',
                            style: AppTheme.bodySmall.copyWith(
                              color: AppTheme.textSecondary,
                            ),
                          ),
                          const SizedBox(height: 4),
                          _isLoadingBalance
                              ? const SizedBox(
                                  width: 60,
                                  height: 16,
                                  child: LinearProgressIndicator(),
                                )
                              : Text(
                                  '₦${_walletBalance.toStringAsFixed(2)}',
                                  style: AppTheme.heading3.copyWith(
                                    color: AppTheme.primaryColor,
                                    fontWeight: FontWeight.bold,
                                  ),
                                ),
                        ],
                      ),
                    ],
                  ),
                  if (!_isLoadingBalance)
                    IconButton(
                      icon: const Icon(Icons.refresh),
                      onPressed: _loadWalletBalance,
                      color: AppTheme.primaryColor,
                    ),
                ],
              ),
            ),
            const SizedBox(height: 24),
            
            // Balance Status Message
            if (_amountController.text.isNotEmpty)
              Padding(
                padding: const EdgeInsets.only(bottom: 8),
                child: Text(
                  _walletBalance >= parseFormattedNumber(_amountController.text)
                      ? '✓ Sufficient balance available'
                      : '⚠ Insufficient balance. Please top up your wallet.',
                  style: AppTheme.bodySmall.copyWith(
                    color: _walletBalance >= (double.tryParse(_amountController.text) ?? 0)
                        ? AppTheme.successColor
                        : Colors.orange,
                  ),
                  textAlign: TextAlign.center,
                ),
              ),
            const SizedBox(height: 24),

            // Purchase Button
            SizedBox(
              width: double.infinity,
              child: ElevatedButton(
                onPressed: _isLoading ? null : _purchaseAirtime,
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
                        'Recharge Airtime',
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
                'Minimum recharge: ₦50',
                style: AppTheme.bodySmall.copyWith(
                  color: AppTheme.textSecondary,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}


