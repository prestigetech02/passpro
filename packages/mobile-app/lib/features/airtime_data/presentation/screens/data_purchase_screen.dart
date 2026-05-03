import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile_app/core/theme/app_theme.dart';
import 'package:mobile_app/core/services/airtime_data_service.dart';
import 'package:mobile_app/core/services/wallet_service.dart';
import 'package:mobile_app/core/providers/user_provider.dart';
import 'package:mobile_app/shared/widgets/minimal_toast.dart';
import 'package:mobile_app/core/services/transaction_pin_service.dart';
import 'package:mobile_app/features/profile/presentation/screens/transaction_pin_setup_screen.dart';
import 'package:mobile_app/features/profile/presentation/screens/transaction_pin_entry_screen.dart';
import 'package:intl/intl.dart';

class DataPurchaseScreen extends ConsumerStatefulWidget {
  const DataPurchaseScreen({super.key});

  @override
  ConsumerState<DataPurchaseScreen> createState() => _DataPurchaseScreenState();
}

class _DataPurchaseScreenState extends ConsumerState<DataPurchaseScreen> {
  final AirtimeDataService _service = AirtimeDataService();
  final WalletService _walletService = WalletService();
  final TransactionPinService _pinService = TransactionPinService();
  final _phoneController = TextEditingController();

  List<Map<String, dynamic>> _networks = [];
  List<Map<String, dynamic>> _dataPlans = [];
  String? _selectedNetwork;
  Map<String, dynamic>? _selectedPlan;
  bool _isLoading = false;
  bool _isLoadingNetworks = true;
  bool _isLoadingPlans = false;
  bool _isLoadingBalance = false;
  
  double _walletBalance = 0.0;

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
            'You need to set a transaction PIN to authorize data purchases. '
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
          title: 'Authorize Data Purchase',
          subtitle: 'Enter your transaction PIN to proceed',
        ),
      ),
    );

    return pinVerified == true;
  }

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
  

  Future<void> _loadNetworks() async {
    try {
      final networks = await _service.getNetworks();
      setState(() {
        _networks = networks;
        _isLoadingNetworks = false;
        if (networks.isNotEmpty) {
          _selectedNetwork = networks[0]['code'] as String;
          // Load plans immediately (phone number is optional for Payscribe)
        }
      });
      // Load plans after networks are loaded (phone number is optional)
      _loadDataPlansIfReady();
    } catch (e) {
      setState(() {
        _isLoadingNetworks = false;
      });
      if (mounted) {
        MinimalToast.showError(context, message: 'Failed to load networks');
      }
    }
  }

  Future<void> _loadDataPlans(String network) async {
    setState(() {
      _isLoadingPlans = true;
      _dataPlans = [];
      _selectedPlan = null;
    });

    try {
      // Get phone number from controller or user profile (optional for Payscribe)
      final phoneNumber = _phoneController.text.trim().isNotEmpty
          ? _phoneController.text.trim()
          : ref.read(userProvider).user?['phone'] as String?;
      
      // Phone number is optional for Payscribe API - we can load plans without it
      final plans = await _service.getDataPlans(network, phoneNumber: phoneNumber?.isNotEmpty == true ? phoneNumber : null);
      
      setState(() {
        _dataPlans = plans;
        _isLoadingPlans = false;
      });
    } catch (e) {
      setState(() {
        _isLoadingPlans = false;
        _dataPlans = [];
      });
      if (mounted) {
        MinimalToast.showError(
          context, 
          message: 'Failed to load data plans: ${e.toString().replaceAll('Exception: ', '')}'
        );
      }
    }
  }

  void _loadUserPhone() {
    final userState = ref.read(userProvider);
    final phone = userState.user?['phone'] as String?;
    if (phone != null && phone.isNotEmpty) {
      _phoneController.text = phone;
      // Load plans after phone is loaded, if network is selected
      WidgetsBinding.instance.addPostFrameCallback((_) {
        _loadDataPlansIfReady();
      });
    }
  }

  /// Load plans when network is selected (phone number is optional)
  void _loadDataPlansIfReady() {
    if (_selectedNetwork != null) {
      _loadDataPlans(_selectedNetwork!);
    }
  }

  Future<void> _purchaseData() async {
    if (_selectedNetwork == null) {
      MinimalToast.showError(context, message: 'Please select a network');
      return;
    }

    if (_selectedPlan == null) {
      MinimalToast.showError(context, message: 'Please select a data plan');
      return;
    }

    if (_phoneController.text.trim().isEmpty) {
      MinimalToast.showError(context, message: 'Please enter phone number');
      return;
    }

    setState(() {
      _isLoading = true;
    });

    try {
      // Use planCode (from Payscribe) or code as fallback - this is the plan_code needed for purchase
      final dataPlan = _selectedPlan!['planCode'] as String? ?? 
                      _selectedPlan!['code'] as String? ?? 
                      _selectedPlan!['name'] as String? ?? 
                      '';
      
      if (dataPlan.isEmpty) {
        MinimalToast.showError(context, message: 'Invalid data plan selected');
        setState(() {
          _isLoading = false;
        });
        return;
      }
      
      final planAmount = (_selectedPlan!['amount'] as num?)?.toDouble() ?? 0.0;
      
      if (planAmount <= 0) {
        MinimalToast.showError(context, message: 'Invalid plan amount');
        setState(() {
          _isLoading = false;
        });
        return;
      }

      // Check if wallet balance is insufficient
      if (_walletBalance < planAmount) {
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

      final result = await _service.purchaseData(
        phoneNumber: _phoneController.text.trim(),
        dataPlan: dataPlan,
        network: _selectedNetwork!,
        amount: planAmount,
        paymentMethod: 'wallet',
      );

      if (mounted) {
        MinimalToast.showSuccess(context, message: 'Data purchase successful!');
        _loadWalletBalance(); // Refresh wallet balance after purchase
        _showSuccessDialog(result);
      }
    } catch (e) {
      if (mounted) {
        MinimalToast.showError(
          context,
          message: 'Failed to purchase data: ${e.toString().replaceAll('Exception: ', '')}',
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

  void _showDataPlanBottomSheet() {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (context) => _DataPlanBottomSheet(
        dataPlans: _dataPlans,
        selectedPlan: _selectedPlan,
        onPlanSelected: (plan) {
          setState(() {
            _selectedPlan = plan;
          });
          Navigator.pop(context);
        },
        formatAmount: _formatAmount,
      ),
    );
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
              'Data purchase successful!',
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
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return SingleChildScrollView(
      padding: const EdgeInsets.all(16),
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
              : Align(
                  alignment: Alignment.centerLeft,
                  child: DropdownButtonFormField<String>(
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
                              Icons.data_usage,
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
                        _selectedPlan = null;
                      });
                      if (value != null) {
                        // Reload plans when network changes (phone number is optional)
                        _loadDataPlans(value);
                      }
                    },
                  ),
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
            onEditingComplete: () {
              // Reload plans when user finishes editing phone number (optional, but may get better plans)
              if (_selectedNetwork != null) {
                _loadDataPlans(_selectedNetwork!);
              }
            },
          ),
          const SizedBox(height: 24),

          // Data Plan Selection Field
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                'Select Data Plan',
                style: AppTheme.bodyLarge.copyWith(
                  fontWeight: FontWeight.w600,
                  color: AppTheme.textPrimary,
                ),
              ),
              if (_selectedNetwork != null && !_isLoadingPlans)
                TextButton.icon(
                  onPressed: () {
                    _loadDataPlans(_selectedNetwork!);
                  },
                  icon: Icon(
                    Icons.refresh,
                    color: AppTheme.primaryColor,
                    size: 16,
                  ),
                  label: Text(
                    'Refresh plans',
                    style: AppTheme.bodySmall.copyWith(
                      color: AppTheme.primaryColor,
                    ),
                  ),
                ),
            ],
          ),
          const SizedBox(height: 8),
          InkWell(
                          onTap: () {
              if (_selectedNetwork == null) {
                MinimalToast.showError(context, message: 'Please select a network first');
                return;
              }
              if (_isLoadingPlans) {
                MinimalToast.showError(context, message: 'Loading data plans...');
                return;
              }
              if (_dataPlans.isEmpty) {
                MinimalToast.showError(context, message: 'No data plans available. Please refresh.');
                return;
              }
              _showDataPlanBottomSheet();
                          },
                          child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 16),
                            decoration: BoxDecoration(
                color: AppTheme.surfaceColor,
                borderRadius: BorderRadius.circular(8),
                              border: Border.all(
                  color: _selectedPlan != null
                                    ? AppTheme.primaryColor
                                    : AppTheme.borderColor.withOpacity(0.5),
                  width: _selectedPlan != null ? 1.5 : 1,
                              ),
                            ),
                            child: Row(
                              children: [
                  Icon(
                    Icons.data_usage,
                    color: _selectedPlan != null
                                        ? AppTheme.primaryColor
                        : AppTheme.textSecondary,
                                    size: 20,
                                  ),
                  const SizedBox(width: 12),
                                Expanded(
                    child: _selectedPlan != null
                        ? Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                _selectedPlan!['name'] as String? ?? 'Unknown Plan',
                                style: AppTheme.bodyMedium.copyWith(
                                          fontWeight: FontWeight.w600,
                                  fontSize: 14,
                                ),
                              ),
                              if (_selectedPlan!['validity'] != null) ...[
                                const SizedBox(height: 2),
                                Text(
                                  _selectedPlan!['validity'] as String,
                                  style: AppTheme.bodySmall.copyWith(
                                    color: AppTheme.textSecondary,
                                    fontSize: 12,
                                  ),
                                ),
                              ],
                            ],
                          )
                        : Text(
                            _isLoadingPlans
                                ? 'Loading data plans...'
                                : 'Tap to select a data plan',
                            style: AppTheme.bodyMedium.copyWith(
                              color: AppTheme.textSecondary,
                            ),
                          ),
                  ),
                  if (_selectedPlan != null) ...[
                    const SizedBox(width: 8),
                    Text(
                      '₦${_formatAmount((_selectedPlan!['amount'] as num?)?.toDouble() ?? 0)}',
                      style: AppTheme.bodyMedium.copyWith(
                        color: AppTheme.primaryColor,
                        fontWeight: FontWeight.bold,
                        fontSize: 14,
                      ),
                    ),
                  ],
                  const SizedBox(width: 8),
                  Icon(
                    Icons.arrow_forward_ios,
                    color: AppTheme.textSecondary,
                    size: 16,
                  ),
                ],
              ),
            ),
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
          if (_selectedPlan != null)
            Padding(
              padding: const EdgeInsets.only(bottom: 8),
              child: Text(
                _walletBalance >= ((_selectedPlan!['amount'] as num?)?.toDouble() ?? 0)
                    ? '✓ Sufficient balance available'
                    : '⚠ Insufficient balance. Please top up your wallet.',
                style: AppTheme.bodySmall.copyWith(
                  color: _walletBalance >= ((_selectedPlan!['amount'] as num?)?.toDouble() ?? 0)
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
              onPressed: _isLoading || _selectedPlan == null ? null : _purchaseData,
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
                      'Purchase Data',
                      style: TextStyle(
                        color: Colors.white,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
            ),
          ),
        ],
      ),
    );
  }
}

// Data Plan Bottom Sheet Widget
class _DataPlanBottomSheet extends StatelessWidget {
  final List<Map<String, dynamic>> dataPlans;
  final Map<String, dynamic>? selectedPlan;
  final Function(Map<String, dynamic>) onPlanSelected;
  final String Function(double) formatAmount;

  const _DataPlanBottomSheet({
    required this.dataPlans,
    this.selectedPlan,
    required this.onPlanSelected,
    required this.formatAmount,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      height: MediaQuery.of(context).size.height * 0.8,
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: const BorderRadius.only(
          topLeft: Radius.circular(24),
          topRight: Radius.circular(24),
        ),
      ),
      child: Column(
        children: [
          // Handle bar
          Container(
            margin: const EdgeInsets.only(top: 12),
            width: 40,
            height: 4,
            decoration: BoxDecoration(
              color: AppTheme.borderColor,
              borderRadius: BorderRadius.circular(2),
            ),
          ),
          // Header
          Padding(
            padding: const EdgeInsets.all(24),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(
                  'Select Data Plan',
                  style: AppTheme.heading2.copyWith(
                    fontWeight: FontWeight.bold,
                  ),
                ),
                IconButton(
                  icon: const Icon(Icons.close),
                  onPressed: () => Navigator.pop(context),
                ),
              ],
            ),
          ),
          // Plans List
          Expanded(
            child: dataPlans.isEmpty
                ? Center(
                    child: Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Icon(
                          Icons.data_usage_outlined,
                          size: 64,
                          color: AppTheme.textSecondary.withOpacity(0.5),
                        ),
                        const SizedBox(height: 16),
                        Text(
                          'No data plans available',
                          style: AppTheme.bodyLarge.copyWith(
                            color: AppTheme.textSecondary,
                          ),
                        ),
                      ],
                    ),
                  )
                : ListView.builder(
                    padding: const EdgeInsets.symmetric(horizontal: 16),
                    itemCount: dataPlans.length,
                    itemBuilder: (context, index) {
                      final plan = dataPlans[index];
                      final isSelected = selectedPlan == plan;
                      final name = plan['name'] as String? ??
                          plan['code'] as String? ??
                          'Unknown Plan';
                      final amount = plan['amount'] as num? ?? 0;
                      final validity = plan['validity'] as String?;

                      return InkWell(
                        onTap: () => onPlanSelected(plan),
                        child: Container(
                          margin: const EdgeInsets.only(bottom: 12),
                          padding: const EdgeInsets.all(16),
                          decoration: BoxDecoration(
                            color: isSelected
                                ? AppTheme.primaryColor.withOpacity(0.1)
                                : AppTheme.surfaceColor,
                            borderRadius: BorderRadius.circular(12),
                            border: Border.all(
                              color: isSelected
                                  ? AppTheme.primaryColor
                                  : AppTheme.borderColor.withOpacity(0.5),
                              width: isSelected ? 1.5 : 1,
                            ),
                          ),
                          child: Row(
                            children: [
                              Container(
                                padding: const EdgeInsets.all(8),
                                decoration: BoxDecoration(
                                  color: isSelected
                                      ? AppTheme.primaryColor
                                      : AppTheme.primaryColor.withOpacity(0.1),
                                  borderRadius: BorderRadius.circular(8),
                                ),
                                child: Icon(
                                  isSelected ? Icons.check_circle : Icons.data_usage,
                                  color: isSelected
                                      ? Colors.white
                                      : AppTheme.primaryColor,
                                  size: 20,
                                ),
                              ),
                              const SizedBox(width: 16),
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      name,
                                      style: AppTheme.bodyLarge.copyWith(
                                        fontWeight: FontWeight.w600,
                                        fontSize: 12,
                                      ),
                                    ),
                                    if (validity != null) ...[
                                      const SizedBox(height: 4),
                                      Text(
                                        validity,
                                        style: AppTheme.bodySmall.copyWith(
                                          color: AppTheme.textSecondary,
                                        ),
                                      ),
                                    ],
                                  ],
                                ),
                              ),
                              Text(
                                '₦${formatAmount(amount.toDouble())}',
                                style: AppTheme.heading3.copyWith(
                                  color: AppTheme.primaryColor,
                                  fontWeight: FontWeight.bold,
                                  fontSize: 12,
                                ),
                              ),
                            ],
                          ),
                        ),
                      );
                    },
            ),
          ),
        ],
      ),
    );
  }
}


