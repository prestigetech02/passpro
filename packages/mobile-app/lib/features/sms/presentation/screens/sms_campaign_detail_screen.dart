import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile_app/core/theme/app_theme.dart';
import 'package:mobile_app/core/services/sms_service.dart';
import 'package:mobile_app/core/services/wallet_service.dart';
import 'package:mobile_app/shared/widgets/minimal_toast.dart';

class SmsCampaignDetailScreen extends ConsumerStatefulWidget {
  final String campaignId;

  const SmsCampaignDetailScreen({
    super.key,
    required this.campaignId,
  });

  @override
  ConsumerState<SmsCampaignDetailScreen> createState() => _SmsCampaignDetailScreenState();
}

class _SmsCampaignDetailScreenState extends ConsumerState<SmsCampaignDetailScreen> {
  final SmsService _smsService = SmsService();
  final WalletService _walletService = WalletService();
  Map<String, dynamic>? _campaign;
  bool _isLoading = true;
  String? _error;
  bool _isSending = false;
  
  // SMS cost per message (NGN)
  static const double SMS_COST_PER_MESSAGE = 4.0;

  @override
  void initState() {
    super.initState();
    _loadCampaign();
  }

  Future<void> _loadCampaign() async {
    setState(() {
      _isLoading = true;
      _error = null;
    });

    try {
      final campaign = await _smsService.getCampaignDetails(widget.campaignId);
      setState(() {
        _campaign = campaign;
        _isLoading = false;
      });
    } catch (e) {
      setState(() {
        _error = e.toString();
        _isLoading = false;
      });
    }
  }

  Future<void> _sendCampaign() async {
    if (_campaign == null) return;

    final status = _campaign!['status'] as String? ?? '';
    if (status == 'sending' || status == 'completed') {
      MinimalToast.showError(context, message: 'Campaign already sent');
      return;
    }

    // Show payment method selection
    final totalRecipients = (_campaign!['total_recipients'] as num?)?.toInt() ?? 0;
    final estimatedCost = totalRecipients * SMS_COST_PER_MESSAGE;

    if (totalRecipients == 0) {
      MinimalToast.showError(context, message: 'No recipients found for this campaign');
      return;
    }

    // Show payment selection bottom sheet
    _showPaymentSelection(estimatedCost);
  }

  Future<void> _showPaymentSelection(double estimatedCost) async {
    // Load wallet balance
    double walletBalance = 0.0;
    try {
      final balanceData = await _walletService.getBalance();
      walletBalance = (balanceData['balance'] as num?)?.toDouble() ?? 0.0;
    } catch (e) {
      // Failed to load balance, continue anyway
    }

    final paymentMethod = await showModalBottomSheet<String>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (context) => _SmsPaymentBottomSheet(
        estimatedCost: estimatedCost,
        walletBalance: walletBalance,
        recipientCount: (_campaign!['total_recipients'] as num?)?.toInt() ?? 0,
      ),
    );

    if (paymentMethod != null && mounted) {
      await _processCampaignSend(paymentMethod);
    }
  }

  Future<void> _processCampaignSend(String paymentMethod) async {
    setState(() {
      _isSending = true;
    });

    try {
      await _smsService.sendCampaign(
        widget.campaignId,
        paymentMethod: paymentMethod,
      );
      
      // Wallet balance will be automatically updated on next load

      if (mounted) {
        MinimalToast.showSuccess(context, message: 'Campaign sent successfully');
        _loadCampaign();
      }
    } catch (e) {
      if (mounted) {
        MinimalToast.showError(context, message: 'Failed to send campaign: ${e.toString()}');
      }
    } finally {
      if (mounted) {
        setState(() {
          _isSending = false;
        });
      }
    }
  }

  Future<void> _cancelCampaign() async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Cancel Campaign'),
        content: const Text('Are you sure you want to cancel this campaign?'),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: const Text('No'),
          ),
          ElevatedButton(
            onPressed: () => Navigator.pop(context, true),
            style: ElevatedButton.styleFrom(backgroundColor: AppTheme.errorColor),
            child: const Text('Yes, Cancel'),
          ),
        ],
      ),
    );

    if (confirmed == true) {
      try {
        await _smsService.cancelCampaign(widget.campaignId);
        MinimalToast.showSuccess(context, message: 'Campaign cancelled');
        Navigator.pop(context, true);
      } catch (e) {
        MinimalToast.showError(context, message: 'Failed to cancel campaign');
      }
    }
  }

  String _getStatusColor(String status) {
    switch (status.toLowerCase()) {
      case 'completed':
        return '#4CAF50';
      case 'sending':
        return '#2196F3';
      case 'failed':
        return '#F44336';
      case 'scheduled':
        return '#FF9800';
      case 'draft':
        return '#9E9E9E';
      default:
        return '#9E9E9E';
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
          'Campaign Details',
          style: AppTheme.heading3.copyWith(
            color: AppTheme.textPrimary,
            fontWeight: FontWeight.bold,
          ),
        ),
        actions: [
          IconButton(
            icon: const Icon(Icons.refresh, color: AppTheme.textPrimary),
            onPressed: _loadCampaign,
          ),
        ],
      ),
      body: _isLoading
          ? const Center(child: CircularProgressIndicator())
          : _error != null
              ? Center(
                  child: Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Icon(
                        Icons.error_outline,
                        size: 64,
                        color: AppTheme.errorColor.withOpacity(0.5),
                      ),
                      const SizedBox(height: 16),
                      Text(
                        'Failed to load campaign',
                        style: AppTheme.bodyLarge.copyWith(
                          color: AppTheme.textSecondary,
                        ),
                      ),
                      const SizedBox(height: 16),
                      ElevatedButton(
                        onPressed: _loadCampaign,
                        child: const Text('Retry'),
                      ),
                    ],
                  ),
                )
              : _campaign == null
                  ? const Center(child: Text('Campaign not found'))
                  : RefreshIndicator(
                      onRefresh: _loadCampaign,
                      child: SingleChildScrollView(
                        padding: const EdgeInsets.all(16),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            // Status Badge
                            Container(
                              padding: const EdgeInsets.symmetric(
                                horizontal: 12,
                                vertical: 6,
                              ),
                              decoration: BoxDecoration(
                                color: _parseColor(_getStatusColor(
                                        _campaign!['status'] as String? ?? 'draft'))
                                    .withOpacity(0.1),
                                borderRadius: BorderRadius.circular(20),
                              ),
                              child: Text(
                                _campaign!['status'] as String? ?? 'Draft',
                                style: AppTheme.bodySmall.copyWith(
                                  color: _parseColor(_getStatusColor(
                                      _campaign!['status'] as String? ?? 'draft')),
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                            ),
                            const SizedBox(height: 24),

                            // Campaign Info
                            _buildInfoRow('Name', _campaign!['name'] as String? ?? ''),
                            const SizedBox(height: 16),
                            _buildInfoRow('Event', _campaign!['event_title'] as String? ?? ''),
                            const SizedBox(height: 16),
                            _buildInfoRow(
                              'Recipients',
                              _campaign!['recipient_type'] as String? ?? '',
                            ),
                            const SizedBox(height: 16),
                            _buildInfoRow(
                              'Message',
                              _campaign!['message'] as String? ?? '',
                            ),
                            const SizedBox(height: 24),

                            // Statistics
                            Text(
                              'Statistics',
                              style: AppTheme.heading3.copyWith(
                                fontWeight: FontWeight.bold,
                              ),
                            ),
                            const SizedBox(height: 16),
                            Row(
                              children: [
                                Expanded(
                                  child: _buildStatCard(
                                    'Total',
                                    '${_campaign!['total_recipients'] ?? 0}',
                                    Icons.people_outline,
                                  ),
                                ),
                                const SizedBox(width: 12),
                                Expanded(
                                  child: _buildStatCard(
                                    'Sent',
                                    '${_campaign!['sent_count'] ?? 0}',
                                    Icons.send_outlined,
                                    AppTheme.primaryColor,
                                  ),
                                ),
                              ],
                            ),
                            const SizedBox(height: 12),
                            Row(
                              children: [
                                Expanded(
                                  child: _buildStatCard(
                                    'Delivered',
                                    '${_campaign!['delivery_count'] ?? 0}',
                                    Icons.check_circle_outline,
                                    Colors.green,
                                  ),
                                ),
                                const SizedBox(width: 12),
                                Expanded(
                                  child: _buildStatCard(
                                    'Failed',
                                    '${_campaign!['failed_count'] ?? 0}',
                                    Icons.error_outline,
                                    AppTheme.errorColor,
                                  ),
                                ),
                              ],
                            ),
                            const SizedBox(height: 24),

                            // Actions
                            if ((_campaign!['status'] as String? ?? '') == 'draft' ||
                                (_campaign!['status'] as String? ?? '') == 'scheduled') ...[
                              SizedBox(
                                width: double.infinity,
                                child: ElevatedButton(
                                  onPressed: _isSending ? null : _sendCampaign,
                                  style: ElevatedButton.styleFrom(
                                    backgroundColor: AppTheme.primaryColor,
                                    padding: const EdgeInsets.symmetric(vertical: 16),
                                  ),
                                  child: _isSending
                                      ? const SizedBox(
                                          height: 20,
                                          width: 20,
                                          child: CircularProgressIndicator(
                                            strokeWidth: 2,
                                            valueColor:
                                                AlwaysStoppedAnimation<Color>(Colors.white),
                                          ),
                                        )
                                      : const Text(
                                          'Send Now',
                                          style: TextStyle(
                                            color: Colors.white,
                                            fontWeight: FontWeight.w600,
                                          ),
                                        ),
                                ),
                              ),
                              const SizedBox(height: 12),
                              SizedBox(
                                width: double.infinity,
                                child: OutlinedButton(
                                  onPressed: _cancelCampaign,
                                  style: OutlinedButton.styleFrom(
                                    padding: const EdgeInsets.symmetric(vertical: 16),
                                  ),
                                  child: const Text('Cancel Campaign'),
                                ),
                              ),
                            ],
                          ],
                        ),
                      ),
                    ),
    );
  }

  Widget _buildInfoRow(String label, String value) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          label,
          style: AppTheme.bodySmall.copyWith(
            color: AppTheme.textSecondary,
            fontWeight: FontWeight.w600,
          ),
        ),
        const SizedBox(height: 4),
        Text(
          value,
          style: AppTheme.bodyLarge.copyWith(
            color: AppTheme.textPrimary,
          ),
        ),
      ],
    );
  }

  Widget _buildStatCard(String label, String value, IconData icon, [Color? color]) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: AppTheme.surfaceColor,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(
          color: AppTheme.borderColor.withOpacity(0.5),
        ),
      ),
      child: Column(
        children: [
          Icon(
            icon,
            color: color ?? AppTheme.textSecondary,
            size: 24,
          ),
          const SizedBox(height: 8),
          Text(
            value,
            style: AppTheme.heading3.copyWith(
              color: color ?? AppTheme.textPrimary,
              fontWeight: FontWeight.bold,
            ),
          ),
          const SizedBox(height: 4),
          Text(
            label,
            style: AppTheme.bodySmall.copyWith(
              color: AppTheme.textSecondary,
            ),
          ),
        ],
      ),
    );
  }

  Color _parseColor(String hexColor) {
    try {
      return Color(int.parse(hexColor.replaceAll('#', ''), radix: 16) + 0xFF000000);
    } catch (e) {
      return AppTheme.textSecondary;
    }
  }
}

/// SMS Payment Selection Bottom Sheet
class _SmsPaymentBottomSheet extends StatelessWidget {
  final double estimatedCost;
  final double walletBalance;
  final int recipientCount;

  const _SmsPaymentBottomSheet({
    required this.estimatedCost,
    required this.walletBalance,
    required this.recipientCount,
  });

  String _formatPrice(double price) {
    return '₦${price.toStringAsFixed(0).replaceAllMapped(
      RegExp(r'(\d{1,3})(?=(\d{3})+(?!\d))'),
      (Match m) => '${m[1]},',
    )}';
  }

  @override
  Widget build(BuildContext context) {
    final isWalletSufficient = walletBalance >= estimatedCost;
    final isZeroBalance = walletBalance <= 0;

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
                'Send SMS Campaign',
                style: AppTheme.heading3.copyWith(
                  fontWeight: FontWeight.bold,
                ),
              ),
              const SizedBox(height: 8),
              Text(
                'Choose your payment method',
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
                          'Estimated Cost',
                          style: AppTheme.bodySmall.copyWith(
                            color: AppTheme.textSecondary,
                          ),
                        ),
                        const SizedBox(height: 4),
                        Text(
                          _formatPrice(estimatedCost),
                          style: AppTheme.heading3.copyWith(
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                      ],
                    ),
                    Column(
                      crossAxisAlignment: CrossAxisAlignment.end,
                      children: [
                        Text(
                          'Recipients',
                          style: AppTheme.bodySmall.copyWith(
                            color: AppTheme.textSecondary,
                          ),
                        ),
                        const SizedBox(height: 4),
                        Text(
                          '$recipientCount',
                          style: AppTheme.bodyLarge.copyWith(
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                        Text(
                          '× ₦4',
                          style: AppTheme.bodySmall.copyWith(
                            color: AppTheme.textSecondary,
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 24),

              // Wallet Payment Option
              GestureDetector(
                onTap: isZeroBalance || !isWalletSufficient
                    ? null
                    : () => Navigator.pop(context, 'wallet'),
                child: Container(
                  width: double.infinity,
                  padding: const EdgeInsets.all(16),
                  decoration: BoxDecoration(
                    color: isZeroBalance || !isWalletSufficient
                        ? AppTheme.surfaceColor.withOpacity(0.5)
                        : AppTheme.primaryColor.withOpacity(0.1),
                    borderRadius: BorderRadius.circular(16),
                    border: Border.all(
                      color: isZeroBalance || !isWalletSufficient
                          ? AppTheme.borderColor
                          : AppTheme.primaryColor,
                      width: isZeroBalance || !isWalletSufficient ? 1 : 1.5,
                    ),
                  ),
                  child: Row(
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
                              'Balance: ${_formatPrice(walletBalance)}',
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
                onTap: () => Navigator.pop(context, 'gateway'),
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

