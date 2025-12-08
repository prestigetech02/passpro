import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile_app/core/theme/app_theme.dart';
import 'package:mobile_app/core/services/wallet_service.dart';

class PromotionPaymentBottomSheet extends ConsumerStatefulWidget {
  final double planAmount;
  final String planName;
  final Function(String paymentMethod) onPaymentSelected;

  const PromotionPaymentBottomSheet({
    super.key,
    required this.planAmount,
    required this.planName,
    required this.onPaymentSelected,
  });

  static void show({
    required BuildContext context,
    required double planAmount,
    required String planName,
    required Function(String paymentMethod) onPaymentSelected,
  }) {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (context) => PromotionPaymentBottomSheet(
        planAmount: planAmount,
        planName: planName,
        onPaymentSelected: onPaymentSelected,
      ),
    );
  }

  @override
  ConsumerState<PromotionPaymentBottomSheet> createState() => _PromotionPaymentBottomSheetState();
}

class _PromotionPaymentBottomSheetState extends ConsumerState<PromotionPaymentBottomSheet> {
  final WalletService _walletService = WalletService();
  double _walletBalance = 0.0;
  bool _isLoadingBalance = false;

  @override
  void initState() {
    super.initState();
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
    }
  }

  String _formatPrice(double price) {
    return '₦${price.toStringAsFixed(0).replaceAllMapped(
      RegExp(r'(\d{1,3})(?=(\d{3})+(?!\d))'),
      (Match m) => '${m[1]},',
    )}';
  }

  @override
  Widget build(BuildContext context) {
    final isWalletSufficient = _walletBalance >= widget.planAmount;
    final isZeroBalance = _walletBalance <= 0;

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
                'Activate Promotion',
                style: AppTheme.heading3.copyWith(
                  fontWeight: FontWeight.bold,
                ),
              ),
              const SizedBox(height: 8),
              Text(
                'Choose your payment method for ${widget.planName}',
                style: AppTheme.bodyMedium.copyWith(
                  color: AppTheme.textSecondary,
                ),
              ),
              const SizedBox(height: 24),

              // Cost Summary
              Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: AppTheme.surfaceColor,
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: AppTheme.borderColor.withOpacity(0.5)),
                ),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'Promotion Cost',
                          style: AppTheme.bodySmall.copyWith(
                            color: AppTheme.textSecondary,
                          ),
                        ),
                        const SizedBox(height: 4),
                        Text(
                          _formatPrice(widget.planAmount),
                          style: AppTheme.heading3.copyWith(
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                      ],
                    ),
                    Icon(
                      Icons.star,
                      color: AppTheme.primaryColor,
                      size: 32,
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 24),

              // Wallet Payment Option
              GestureDetector(
                onTap: _isLoadingBalance
                    ? null
                    : (isZeroBalance || !isWalletSufficient
                        ? null
                        : () {
                            widget.onPaymentSelected('wallet');
                            Navigator.pop(context);
                          }),
                child: Container(
                  width: double.infinity,
                  padding: const EdgeInsets.all(16),
                  decoration: BoxDecoration(
                    color: _isLoadingBalance
                        ? AppTheme.surfaceColor.withOpacity(0.5)
                        : (isZeroBalance || !isWalletSufficient
                            ? AppTheme.surfaceColor.withOpacity(0.5)
                            : AppTheme.primaryColor.withOpacity(0.1)),
                    borderRadius: BorderRadius.circular(16),
                    border: Border.all(
                      color: _isLoadingBalance
                          ? AppTheme.borderColor
                          : (isZeroBalance || !isWalletSufficient
                              ? AppTheme.borderColor
                              : AppTheme.primaryColor),
                      width: _isLoadingBalance
                          ? 1
                          : (isZeroBalance || !isWalletSufficient ? 1 : 1.5),
                    ),
                  ),
                  child: _isLoadingBalance
                      ? const Row(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            SizedBox(
                              width: 20,
                              height: 20,
                              child: CircularProgressIndicator(strokeWidth: 2),
                            ),
                          ],
                        )
                      : Row(
                          children: [
                            Container(
                              padding: const EdgeInsets.all(8),
                              decoration: BoxDecoration(
                                color: isZeroBalance || !isWalletSufficient
                                    ? AppTheme.borderColor
                                    : AppTheme.primaryColor,
                                borderRadius: BorderRadius.circular(8),
                              ),
                              child: const Icon(
                                Icons.account_balance_wallet_outlined,
                                color: Colors.white,
                                size: 24,
                              ),
                            ),
                            const SizedBox(width: 16),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    'Pay with Wallet',
                                    style: AppTheme.bodyLarge.copyWith(
                                      fontWeight: FontWeight.w600,
                                      color: isZeroBalance || !isWalletSufficient
                                          ? AppTheme.textSecondary
                                          : AppTheme.textPrimary,
                                    ),
                                  ),
                                  const SizedBox(height: 4),
                                  Text(
                                    'Balance: ${_formatPrice(_walletBalance)}',
                                    style: AppTheme.bodyMedium.copyWith(
                                      color: isZeroBalance || !isWalletSufficient
                                          ? AppTheme.textSecondary.withOpacity(0.7)
                                          : AppTheme.textPrimary,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            if (!isZeroBalance)
                              Container(
                                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                                decoration: BoxDecoration(
                                  color: isWalletSufficient ? Colors.green : AppTheme.errorColor,
                                  borderRadius: BorderRadius.circular(8),
                                ),
                                child: Text(
                                  isWalletSufficient ? 'Sufficient' : 'Insufficient',
                                  style: AppTheme.bodySmall.copyWith(
                                    color: Colors.white,
                                    fontWeight: FontWeight.w600,
                                    fontSize: 10,
                                  ),
                                ),
                              ),
                          ],
                        ),
                ),
              ),
              const SizedBox(height: 12),

              // Gateway Payment Option
              GestureDetector(
                onTap: () {
                  widget.onPaymentSelected('gateway');
                  Navigator.pop(context);
                },
                child: Container(
                  width: double.infinity,
                  padding: const EdgeInsets.all(16),
                  decoration: BoxDecoration(
                    color: AppTheme.surfaceColor,
                    borderRadius: BorderRadius.circular(16),
                    border: Border.all(
                      color: AppTheme.borderColor,
                      width: 1.5,
                    ),
                  ),
                  child: Row(
                    children: [
                      Container(
                        padding: const EdgeInsets.all(8),
                        decoration: BoxDecoration(
                          color: Colors.blue,
                          borderRadius: BorderRadius.circular(8),
                        ),
                        child: const Icon(
                          Icons.credit_card_outlined,
                          color: Colors.white,
                          size: 24,
                        ),
                      ),
                      const SizedBox(width: 16),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              'Pay with Card/Gateway',
                              style: AppTheme.bodyLarge.copyWith(
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                            const SizedBox(height: 4),
                            Text(
                              'Paystack or Flutterwave',
                              style: AppTheme.bodyMedium.copyWith(
                                color: AppTheme.textSecondary,
                              ),
                            ),
                          ],
                        ),
                      ),
                      const Icon(
                        Icons.arrow_forward_ios,
                        size: 16,
                        color: AppTheme.textSecondary,
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 24),
            ],
          ),
        ),
      ),
    );
  }
}

