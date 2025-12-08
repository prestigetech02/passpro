import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile_app/core/theme/app_theme.dart';
import 'package:mobile_app/core/services/wallet_service.dart';
import 'package:mobile_app/core/providers/points_provider.dart';

class PaymentGatewayBottomSheet extends ConsumerStatefulWidget {
  final Function(String provider) onGatewaySelected;
  final int totalAmount;
  final bool showWalletOption;

  const PaymentGatewayBottomSheet({
    super.key,
    required this.onGatewaySelected,
    required this.totalAmount,
    this.showWalletOption = true,
  });

  static void show({
    required BuildContext context,
    required Function(String provider) onGatewaySelected,
    required int totalAmount,
    bool showWalletOption = true,
  }) {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (context) => PaymentGatewayBottomSheet(
        onGatewaySelected: onGatewaySelected,
        totalAmount: totalAmount,
        showWalletOption: showWalletOption,
      ),
    );
  }

  @override
  ConsumerState<PaymentGatewayBottomSheet> createState() => _PaymentGatewayBottomSheetState();
}

class _PaymentGatewayBottomSheetState extends ConsumerState<PaymentGatewayBottomSheet> {
  final WalletService _walletService = WalletService();
  double _walletBalance = 0.0;
  bool _isLoadingBalance = false;

  @override
  void initState() {
    super.initState();
    _loadWalletBalance();
    // Load points balance if showing PassPoints option (when showWalletOption is false)
    if (!widget.showWalletOption) {
      ref.read(pointsProvider.notifier).refreshPoints();
    }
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
    }
  }

  String _formatPrice(int price) {
    return '₦${price.toString().replaceAllMapped(
      RegExp(r'(\d{1,3})(?=(\d{3})+(?!\d))'),
      (Match m) => '${m[1]},',
    )}';
  }

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: const BorderRadius.only(
          topLeft: Radius.circular(24),
          topRight: Radius.circular(24),
        ),
      ),
      child: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // Drag handle
              Center(
                child: Container(
                  width: 40,
                  height: 4,
                  margin: const EdgeInsets.only(bottom: 24),
                  decoration: BoxDecoration(
                    color: AppTheme.borderColor,
                    borderRadius: BorderRadius.circular(2),
                  ),
                ),
              ),
              // Title
              Text(
                'Select Payment Method',
                style: AppTheme.heading2.copyWith(
                  color: AppTheme.textPrimary,
                  fontWeight: FontWeight.bold,
                  fontSize: 20,
                ),
              ),
              const SizedBox(height: 8),
              Text(
                'Choose your preferred payment gateway',
                style: AppTheme.bodyMedium.copyWith(
                  color: AppTheme.textSecondary,
                ),
              ),
              const SizedBox(height: 24),
              // Total amount
              Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: AppTheme.accentColor.withOpacity(0.1),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text(
                      'Total Amount',
                      style: AppTheme.bodyLarge.copyWith(
                        color: AppTheme.textPrimary,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    Text(
                      _formatPrice(widget.totalAmount),
                      style: AppTheme.heading3.copyWith(
                        color: AppTheme.primaryColor,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 24),
              // Wallet Payment Option (only show if enabled)
              if (widget.showWalletOption && !_isLoadingBalance)
                _WalletPaymentButton(
                  balance: _walletBalance,
                  totalAmount: widget.totalAmount,
                  onTap: () {
                    Navigator.pop(context);
                    widget.onGatewaySelected('wallet');
                  },
                ),
              if (widget.showWalletOption && !_isLoadingBalance && _walletBalance > 0) const SizedBox(height: 16),
              // PassPoints Conversion Option (only show when adding funds, not for ticket purchases)
              if (!widget.showWalletOption)
                Builder(
                  builder: (context) {
                    final pointsState = ref.watch(pointsProvider);
                    final pointsBalance = pointsState.points;
                    final hasSufficientPoints = pointsBalance >= widget.totalAmount;
                    final isDisabled = pointsBalance <= 0;

                    return Column(
                      children: [
                        _PassPointsPaymentButton(
                          pointsBalance: pointsBalance,
                          totalAmount: widget.totalAmount,
                          isDisabled: isDisabled,
                          hasSufficientPoints: hasSufficientPoints,
                          onTap: isDisabled
                              ? null
                              : () {
                                  Navigator.pop(context);
                                  widget.onGatewaySelected('passpoints');
                                },
                        ),
                        const SizedBox(height: 16),
                      ],
                    );
                  },
                ),
              // Payment gateway options
              Column(
                children: [
                  _PaymentGatewayButton(
                    imagePath: 'assets/images/paystack.png',
                    label: 'Paystack',
                    provider: 'paystack',
                    onTap: () {
                      Navigator.pop(context);
                      widget.onGatewaySelected('paystack');
                    },
                  ),
                  const SizedBox(height: 16),
                  _PaymentGatewayButton(
                    imagePath: 'assets/images/fw-logo.png',
                    label: 'Flutterwave',
                    provider: 'flutterwave',
                    onTap: () {
                      Navigator.pop(context);
                      widget.onGatewaySelected('flutterwave');
                    },
                  ),
                ],
              ),
              const SizedBox(height: 24),
            ],
          ),
        ),
      ),
    );
  }
}

class _PaymentGatewayButton extends StatelessWidget {
  final String imagePath;
  final String label;
  final String provider;
  final VoidCallback onTap;

  const _PaymentGatewayButton({
    required this.imagePath,
    required this.label,
    required this.provider,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final isComingSoon = provider == 'flutterwave';
    
    return GestureDetector(
      onTap: isComingSoon ? null : onTap,
      child: Container(
        width: double.infinity,
        height: 84,
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(
            color: AppTheme.borderColor,
            width: 1,
          ),
        ),
        child: Stack(
          children: [
            ClipRRect(
              borderRadius: BorderRadius.circular(16),
              child: Opacity(
                opacity: isComingSoon ? 0.5 : 1.0,
                child: provider == 'paystack'
                    ? Transform.scale(
                        scale: 0.45,
                        child: Image.asset(
                          imagePath,
                          fit: BoxFit.contain,
                          width: double.infinity,
                          height: double.infinity,
                          errorBuilder: (context, error, stackTrace) {
                            // Debug: Print error to help diagnose
                            print('❌ Image load error for $imagePath: $error');
                            print('Stack trace: $stackTrace');
                            return Container(
                              width: double.infinity,
                              height: double.infinity,
                              color: AppTheme.borderColor.withOpacity(0.1),
                              child: Icon(
                                Icons.payment,
                                size: 40,
                                color: AppTheme.textSecondary,
                              ),
                            );
                          },
                        ),
                      )
                    : Image.asset(
                        imagePath,
                        fit: BoxFit.contain,
                        width: double.infinity,
                        height: double.infinity,
                        errorBuilder: (context, error, stackTrace) {
                          // Debug: Print error to help diagnose
                          print('❌ Image load error for $imagePath: $error');
                          print('Stack trace: $stackTrace');
                          return Container(
                            width: double.infinity,
                            height: double.infinity,
                            color: AppTheme.borderColor.withOpacity(0.1),
                            child: Icon(
                              Icons.payment,
                              size: 40,
                              color: AppTheme.textSecondary,
                            ),
                          );
                        },
                      ),
              ),
            ),
            if (isComingSoon)
              Positioned(
                top: 8,
                right: 8,
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                  decoration: BoxDecoration(
                    color: AppTheme.primaryColor,
                    borderRadius: BorderRadius.circular(8),
                  ),
                  child: Text(
                    'Coming Soon',
                    style: AppTheme.bodySmall.copyWith(
                      color: Colors.white,
                      fontWeight: FontWeight.w600,
                      fontSize: 10,
                    ),
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }
}

class _WalletPaymentButton extends StatelessWidget {
  final double balance;
  final int totalAmount;
  final VoidCallback onTap;

  const _WalletPaymentButton({
    required this.balance,
    required this.totalAmount,
    required this.onTap,
  });

  String _formatPriceDouble(double price) {
    return '₦${price.toStringAsFixed(0).replaceAllMapped(
      RegExp(r'(\d{1,3})(?=(\d{3})+(?!\d))'),
      (Match m) => '${m[1]},',
    )}';
  }

  @override
  Widget build(BuildContext context) {
    final hasSufficientBalance = balance >= totalAmount;
    final isDisabled = balance <= 0;

    return GestureDetector(
      onTap: isDisabled ? null : onTap,
      child: Container(
        width: double.infinity,
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(
          color: hasSufficientBalance
              ? AppTheme.primaryColor.withOpacity(0.1)
              : Colors.white,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(
            color: hasSufficientBalance
                ? AppTheme.primaryColor
                : AppTheme.borderColor,
            width: hasSufficientBalance ? 2 : 1,
          ),
        ),
        child: Row(
          children: [
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: hasSufficientBalance
                    ? AppTheme.primaryColor
                    : AppTheme.primaryColor.withOpacity(0.1),
                borderRadius: BorderRadius.circular(10),
              ),
              child: Icon(
                Icons.account_balance_wallet,
                color: hasSufficientBalance ? Colors.white : AppTheme.primaryColor,
                size: 24,
              ),
            ),
            const SizedBox(width: 16),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Text(
                        'Wallet',
                        style: AppTheme.bodyLarge.copyWith(
                          fontWeight: FontWeight.w600,
                          color: AppTheme.textPrimary,
                        ),
                      ),
                      if (hasSufficientBalance) ...[
                        const SizedBox(width: 8),
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                          decoration: BoxDecoration(
                            color: Colors.green,
                            borderRadius: BorderRadius.circular(4),
                          ),
                          child: Text(
                            'Sufficient',
                            style: AppTheme.bodySmall.copyWith(
                              color: Colors.white,
                              fontWeight: FontWeight.w600,
                              fontSize: 10,
                            ),
                          ),
                        ),
                      ],
                    ],
                  ),
                  const SizedBox(height: 4),
                  Text(
                    'Balance: ${_formatPriceDouble(balance)}',
                    style: AppTheme.bodySmall.copyWith(
                      color: AppTheme.textSecondary,
                    ),
                  ),
                  if (!hasSufficientBalance && balance > 0) ...[
                    const SizedBox(height: 4),
                    Text(
                      'Insufficient balance. Top up your wallet or use card payment.',
                      style: AppTheme.bodySmall.copyWith(
                        color: Colors.orange,
                        fontSize: 11,
                      ),
                    ),
                  ],
                ],
              ),
            ),
            if (isDisabled)
              Icon(
                Icons.block,
                color: AppTheme.textSecondary.withOpacity(0.5),
                size: 20,
              )
            else
              Icon(
                Icons.chevron_right,
                color: AppTheme.textSecondary,
                size: 20,
              ),
          ],
        ),
      ),
    );
  }
}

class _PassPointsPaymentButton extends StatelessWidget {
  final int pointsBalance;
  final int totalAmount;
  final bool isDisabled;
  final bool hasSufficientPoints;
  final VoidCallback? onTap;

  const _PassPointsPaymentButton({
    required this.pointsBalance,
    required this.totalAmount,
    required this.isDisabled,
    required this.hasSufficientPoints,
    this.onTap,
  });

  String _formatPrice(int price) {
    return '₦${price.toString().replaceAllMapped(
      RegExp(r'(\d{1,3})(?=(\d{3})+(?!\d))'),
      (Match m) => '${m[1]},',
    )}';
  }

  String _formatPoints(int points) {
    return points.toString().replaceAllMapped(
      RegExp(r'(\d{1,3})(?=(\d{3})+(?!\d))'),
      (Match m) => '${m[1]},',
    );
  }

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
        width: double.infinity,
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(
          color: hasSufficientPoints
              ? AppTheme.primaryColor.withOpacity(0.1)
              : Colors.white,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(
            color: hasSufficientPoints
                ? AppTheme.primaryColor
                : AppTheme.borderColor,
            width: hasSufficientPoints ? 2 : 1,
          ),
        ),
        child: Row(
          children: [
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: hasSufficientPoints
                    ? AppTheme.primaryColor
                    : AppTheme.primaryColor.withOpacity(0.1),
                borderRadius: BorderRadius.circular(10),
              ),
              child: Icon(
                Icons.stars,
                color: hasSufficientPoints ? Colors.white : AppTheme.primaryColor,
                size: 24,
              ),
            ),
            const SizedBox(width: 16),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Text(
                        'PassPoints',
                        style: AppTheme.bodyLarge.copyWith(
                          fontWeight: FontWeight.w600,
                          color: AppTheme.textPrimary,
                        ),
                      ),
                      if (hasSufficientPoints) ...[
                        const SizedBox(width: 8),
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                          decoration: BoxDecoration(
                            color: Colors.green,
                            borderRadius: BorderRadius.circular(4),
                          ),
                          child: Text(
                            'Sufficient',
                            style: AppTheme.bodySmall.copyWith(
                              color: Colors.white,
                              fontWeight: FontWeight.w600,
                              fontSize: 10,
                            ),
                          ),
                        ),
                      ],
                    ],
                  ),
                  const SizedBox(height: 4),
                  Text(
                    'Balance: ${_formatPoints(pointsBalance)} PassPoints (${_formatPrice(pointsBalance)})',
                    style: AppTheme.bodySmall.copyWith(
                      color: AppTheme.textSecondary,
                    ),
                  ),
                  if (!hasSufficientPoints && pointsBalance > 0) ...[
                    const SizedBox(height: 4),
                    Text(
                      'Insufficient PassPoints. Need ${_formatPoints(totalAmount)} PassPoints (${_formatPrice(totalAmount)}).',
                      style: AppTheme.bodySmall.copyWith(
                        color: Colors.orange,
                        fontSize: 11,
                      ),
                    ),
                  ],
                  if (pointsBalance == 0) ...[
                    const SizedBox(height: 4),
                    Text(
                      'You have no PassPoints. Earn points by booking tickets!',
                      style: AppTheme.bodySmall.copyWith(
                        color: Colors.orange,
                        fontSize: 11,
                      ),
                    ),
                  ],
                ],
              ),
            ),
            if (isDisabled)
              Icon(
                Icons.block,
                color: AppTheme.textSecondary.withOpacity(0.5),
                size: 20,
              )
            else
              Icon(
                Icons.chevron_right,
                color: AppTheme.textSecondary,
                size: 20,
              ),
          ],
        ),
      ),
    );
  }
}
