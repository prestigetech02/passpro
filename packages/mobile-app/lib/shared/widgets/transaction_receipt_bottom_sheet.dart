import 'dart:io';
import 'dart:ui' as ui;
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:mobile_app/core/theme/app_theme.dart';
import 'package:mobile_app/core/constants/app_constants.dart';
import 'package:intl/intl.dart';
import 'package:share_plus/share_plus.dart';
import 'package:path_provider/path_provider.dart';
import 'package:path/path.dart' as path;

/// Transaction receipt bottom sheet
/// Displays detailed transaction information in a beautiful receipt format
class TransactionReceiptBottomSheet extends StatefulWidget {
  final Map<String, dynamic> transaction;
  final String transactionCategory; // 'airtime_data', 'wallet', 'ticket', etc.

  const TransactionReceiptBottomSheet({
    super.key,
    required this.transaction,
    required this.transactionCategory,
  });

  static void show({
    required BuildContext context,
    required Map<String, dynamic> transaction,
    required String transactionCategory,
  }) {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (context) => TransactionReceiptBottomSheet(
        transaction: transaction,
        transactionCategory: transactionCategory,
      ),
    );
  }

  @override
  State<TransactionReceiptBottomSheet> createState() => _TransactionReceiptBottomSheetState();
}

class _TransactionReceiptBottomSheetState extends State<TransactionReceiptBottomSheet> {
  final GlobalKey _receiptKey = GlobalKey();

  Future<void> _shareReceipt() async {
    try {
      // Show loading indicator
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Generating receipt...'),
            duration: Duration(seconds: 1),
          ),
        );
      }

      // Wait a bit for the UI to render
      await Future.delayed(const Duration(milliseconds: 500));

      // Capture the widget as image
      final RenderRepaintBoundary? boundary = 
          _receiptKey.currentContext?.findRenderObject() as RenderRepaintBoundary?;
      
      if (boundary == null) {
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(
              content: Text('Failed to generate receipt image'),
              backgroundColor: AppTheme.errorColor,
            ),
          );
        }
        return;
      }

      final image = await boundary.toImage(pixelRatio: 3.0);
      final byteData = await image.toByteData(format: ui.ImageByteFormat.png);
      final imageBytes = byteData?.buffer.asUint8List();

      if (imageBytes == null) {
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(
              content: Text('Failed to generate receipt image'),
              backgroundColor: AppTheme.errorColor,
            ),
          );
        }
        return;
      }

      // Save to temporary directory
      final directory = await getTemporaryDirectory();
      final timestamp = DateTime.now().millisecondsSinceEpoch;
      final fileName = 'receipt_$timestamp.png';
      final filePath = path.join(directory.path, fileName);
      final file = File(filePath);
      await file.writeAsBytes(imageBytes);

      // Share the image
      await Share.shareXFiles(
        [XFile(filePath)],
        text: 'Transaction Receipt',
        subject: 'Transaction Receipt',
      );

      // Clean up after a delay
      Future.delayed(const Duration(seconds: 5), () async {
        try {
          if (await file.exists()) {
            await file.delete();
          }
        } catch (e) {
          // Ignore cleanup errors
        }
      });
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Failed to share receipt: ${e.toString()}'),
            backgroundColor: AppTheme.errorColor,
          ),
        );
      }
    }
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
        child: SingleChildScrollView(
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 24),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.center,
              mainAxisAlignment: MainAxisAlignment.center,
              mainAxisSize: MainAxisSize.min,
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
                Row(
                  children: [
                    Expanded(
                      child: Text(
                        'Transaction Receipt',
                        style: AppTheme.heading2.copyWith(
                          fontSize: 18,
                          fontWeight: FontWeight.bold,
                          color: AppTheme.textPrimary,
                        ),
                        textAlign: TextAlign.center,
                      ),
                    ),
                    IconButton(
                      icon: const Icon(Icons.close),
                      onPressed: () => Navigator.pop(context),
                    ),
                  ],
                ),
                const SizedBox(height: 24),
                // Receipt Content (wrapped in RepaintBoundary for screenshot)
                RepaintBoundary(
                  key: _receiptKey,
                  child: Container(
                    color: Colors.white,
                    padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 24), // Add padding for exported image
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.center,
                      mainAxisAlignment: MainAxisAlignment.center,
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        // Receipt Header
                        _buildReceiptHeader(context),
                        const SizedBox(height: 24),

                        // Transaction Details
                        _buildSectionTitle('Transaction Details'),
                        const SizedBox(height: 12),
                        _buildTransactionDetails(),
                      ],
                    ),
                  ),
                ),
                const SizedBox(height: 16),

                // Action Buttons
                _buildActionButtons(context),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildReceiptHeader(BuildContext context) {
    final type = _getTransactionType();
    final icon = _getTransactionIcon();
    final color = _getStatusColor();
    final transactionId = widget.transaction['transaction_id'] as String? ??
                          widget.transaction['id'] as String? ??
                          widget.transaction['reference'] as String? ??
                          'N/A';

    return Column(
      children: [
        // Passpro Logo
        Image.asset(
          AppConstants.logoLight,
          height: 40,
          fit: BoxFit.contain,
        ),
        const SizedBox(height: 24),
        Container(
          padding: const EdgeInsets.all(12),
          decoration: BoxDecoration(
            color: color.withOpacity(0.15),
            shape: BoxShape.circle,
          ),
          child: Icon(
            icon,
            size: 24,
            color: color,
          ),
        ),
        const SizedBox(height: 4),
        Text(
          type,
          style: AppTheme.heading2.copyWith(
            fontSize: 18,
            fontWeight: FontWeight.bold,
            color: AppTheme.textPrimary,
          ),
          textAlign: TextAlign.center,
        ),
        const SizedBox(height: 8),
        Text(
          _getStatusLabel(),
          style: AppTheme.bodyMedium.copyWith(
            color: color,
            fontWeight: FontWeight.w600,
          ),
          textAlign: TextAlign.center,
        ),
        const SizedBox(height: 8),
        Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Flexible(
              child: Text(
                transactionId,
                style: AppTheme.bodySmall.copyWith(
                  color: AppTheme.textSecondary,
                  fontFamily: 'monospace',
                ),
                textAlign: TextAlign.center,
                overflow: TextOverflow.ellipsis,
                maxLines: 1,
              ),
            ),
            const SizedBox(width: 8),
            Material(
              color: Colors.transparent,
              child: InkWell(
                onTap: () {
                  Clipboard.setData(ClipboardData(text: transactionId));
                  ScaffoldMessenger.of(context).showSnackBar(
                    SnackBar(
                      content: const Text('Transaction ID copied to clipboard'),
                      backgroundColor: AppTheme.primaryColor,
                      duration: const Duration(seconds: 2),
                    ),
                  );
                },
                borderRadius: BorderRadius.circular(6),
                child: Container(
                  padding: const EdgeInsets.all(6),
                  decoration: BoxDecoration(
                    color: AppTheme.primaryColor.withOpacity(0.1),
                    borderRadius: BorderRadius.circular(6),
                  ),
                  child: Icon(
                    Icons.copy,
                    size: 18,
                    color: AppTheme.primaryColor,
                  ),
                ),
              ),
            ),
          ],
        ),
      ],
    );
  }

  Widget _buildSectionTitle(String title) {
    return Align(
      alignment: Alignment.center,
      child: Text(
        title,
        style: AppTheme.bodyLarge.copyWith(
          fontWeight: FontWeight.w600,
          color: AppTheme.textPrimary,
        ),
        textAlign: TextAlign.center,
      ),
    );
  }

  Widget _buildTransactionDetails() {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: AppTheme.surfaceColor,
        borderRadius: BorderRadius.circular(12),
      ),
      child: Column(
        children: [
          if (widget.transactionCategory == 'airtime_data') ...[
            _buildDetailRow(
              'Type',
              widget.transaction['type'] == 'data' ? 'Data Purchase' : 'Airtime Recharge',
            ),
            if (widget.transaction['phone_number'] != null)
              _buildDetailRow('Phone Number', widget.transaction['phone_number'] as String, isPhoneNumber: true),
            if (widget.transaction['network'] != null)
              _buildDetailRow('Network', widget.transaction['network'] as String),
            if (widget.transaction['data_plan'] != null)
              _buildDetailRow('Data Plan', widget.transaction['data_plan'] as String),
          ] else if (widget.transactionCategory == 'wallet') ...[
            _buildDetailRow(
              'Type',
              _getTransactionTypeLabel(widget.transaction['transaction_type'] as String? ?? ''),
            ),
            if (widget.transaction['description'] != null)
              _buildDetailRow('Description', widget.transaction['description'] as String),
          ] else if (widget.transactionCategory == 'ticket') ...[
            if (widget.transaction['event_name'] != null)
              _buildDetailRow('Event', widget.transaction['event_name'] as String),
            if (widget.transaction['ticket_type'] != null)
              _buildDetailRow('Ticket Type', widget.transaction['ticket_type'] as String),
            if (widget.transaction['quantity'] != null)
              _buildDetailRow('Quantity', widget.transaction['quantity'].toString()),
            if (widget.transaction['ticket_price'] != null)
              _buildDetailRow('Ticket Price', '₦${(widget.transaction['ticket_price'] as num).toStringAsFixed(2)}'),
          ],
          if (widget.transaction['created_at'] != null)
            _buildDetailRow(
              'Date & Time',
              _formatDateTime(widget.transaction['created_at'] as String),
            ),
          // Amount
          const Divider(height: 24),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                'Amount',
                style: AppTheme.bodyMedium.copyWith(
                  color: AppTheme.textSecondary,
                ),
              ),
              Flexible(
                child: Text(
                  '${_getAmountPrefix()}₦${_parseAmount().toStringAsFixed(2)}',
                  style: AppTheme.heading2.copyWith(
                    fontSize: 18,
                    fontWeight: FontWeight.bold,
                    color: _getAmountColor(),
                  ),
                  textAlign: TextAlign.end,
                  overflow: TextOverflow.ellipsis,
                ),
              ),
            ],
          ),
          // Payment Method
          if (widget.transaction['payment_method'] != null) ...[
            const Divider(height: 24),
            _buildDetailRow(
              'Payment Method',
              _formatPaymentMethod(widget.transaction['payment_method'] as String),
            ),
          ],
        ],
      ),
    );
  }

  String _getAmountPrefix() {
    final isCredit = widget.transactionCategory == 'wallet' && 
                     (widget.transaction['type'] as String? ?? '') == 'credit';
    return isCredit ? '+' : '';
  }

  Color _getAmountColor() {
    final isCredit = widget.transactionCategory == 'wallet' && 
                     (widget.transaction['type'] as String? ?? '') == 'credit';
    return isCredit ? Colors.green : AppTheme.textPrimary;
  }


  Widget _buildActionButtons(BuildContext context) {
    return Row(
      children: [
        Expanded(
          child: OutlinedButton(
            onPressed: _shareReceipt,
            style: OutlinedButton.styleFrom(
              padding: const EdgeInsets.symmetric(vertical: 16),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(12),
              ),
              side: BorderSide(color: AppTheme.primaryColor),
            ),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Icon(
                  Icons.share,
                  color: AppTheme.primaryColor,
                  size: 20,
                ),
                const SizedBox(width: 8),
                Text(
                  'Share',
                  style: AppTheme.bodyLarge.copyWith(
                    color: AppTheme.primaryColor,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ],
            ),
          ),
        ),
        const SizedBox(width: 12),
        Expanded(
          child: ElevatedButton(
            onPressed: () {
              Navigator.pop(context);
            },
            style: ElevatedButton.styleFrom(
              backgroundColor: AppTheme.primaryColor,
              padding: const EdgeInsets.symmetric(vertical: 16),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(12),
              ),
            ),
            child: Text(
              'Close',
              style: AppTheme.bodyLarge.copyWith(
                color: Colors.white,
                fontWeight: FontWeight.w600,
              ),
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildDetailRow(String label, String value, {bool isPhoneNumber = false}) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(
            flex: 2,
            child: Text(
              label,
              style: AppTheme.bodyMedium.copyWith(
                color: AppTheme.textSecondary,
              ),
            ),
          ),
          const SizedBox(width: 8),
          Expanded(
            flex: isPhoneNumber ? 3 : 2,
            child: Text(
              value,
              textAlign: TextAlign.end,
              style: AppTheme.bodyMedium.copyWith(
                fontWeight: FontWeight.w600,
                color: AppTheme.textPrimary,
              ),
              overflow: TextOverflow.ellipsis,
              maxLines: 2,
            ),
          ),
        ],
      ),
    );
  }

  String _getTransactionType() {
    if (widget.transactionCategory == 'airtime_data') {
      return widget.transaction['type'] == 'data' ? 'Data Purchase' : 'Airtime Recharge';
    } else if (widget.transactionCategory == 'wallet') {
      return _getTransactionTypeLabel(widget.transaction['transaction_type'] as String? ?? '');
    } else if (widget.transactionCategory == 'ticket') {
      return 'Ticket Purchase';
    }
    return 'Transaction';
  }

  IconData _getTransactionIcon() {
    if (widget.transactionCategory == 'airtime_data') {
      return widget.transaction['type'] == 'data' 
          ? Icons.data_usage 
          : Icons.phone_android;
    } else if (widget.transactionCategory == 'wallet') {
      final type = widget.transaction['type'] as String? ?? '';
      return type == 'credit' ? Icons.add_circle : Icons.remove_circle;
    } else if (widget.transactionCategory == 'ticket') {
      return Icons.confirmation_number;
    }
    return Icons.receipt_long;
  }

  Color _getStatusColor() {
    final status = widget.transaction['status'] as String? ?? 'pending';
    switch (status.toLowerCase()) {
      case 'success':
      case 'completed':
        return Colors.green;
      case 'pending':
      case 'processing':
        return Colors.orange;
      case 'failed':
        return AppTheme.errorColor;
      default:
        return AppTheme.textSecondary;
    }
  }

  String _getStatusLabel() {
    final status = widget.transaction['status'] as String? ?? 'pending';
    return status.toUpperCase();
  }

  double _parseAmount() {
    final amountValue = widget.transaction['amount'];
    if (amountValue == null) return 0.0;
    if (amountValue is num) {
      return amountValue.toDouble();
    } else if (amountValue is String) {
      return double.tryParse(amountValue) ?? 0.0;
    }
    return 0.0;
  }

  String _formatPaymentMethod(String method) {
    switch (method.toLowerCase()) {
      case 'wallet':
        return 'Wallet';
      case 'gateway':
      case 'card':
        return 'Card Payment';
      case 'bank_transfer':
        return 'Bank Transfer';
      default:
        return method.replaceAll('_', ' ').split(' ').map((word) {
          if (word.isEmpty) return word;
          return word[0].toUpperCase() + word.substring(1).toLowerCase();
        }).join(' ');
    }
  }

  String _formatDateTime(String dateString) {
    try {
      final date = DateTime.parse(dateString);
      return DateFormat('MMM d, y • h:mm a').format(date);
    } catch (e) {
      return dateString;
    }
  }

  String _getTransactionTypeLabel(String type) {
    switch (type) {
      case 'deposit':
        return 'Deposit';
      case 'withdrawal':
        return 'Withdrawal';
      case 'ticket_purchase':
        return 'Ticket Purchase';
      case 'airtime_purchase':
        return 'Airtime Purchase';
      case 'data_purchase':
        return 'Data Purchase';
      case 'sms_campaign':
        return 'SMS Campaign';
      case 'featured_event':
        return 'Featured Event';
      case 'subscription':
        return 'Subscription';
      case 'refund':
        return 'Refund';
      case 'ticket_sale':
        return 'Ticket Sale';
      case 'commission':
        return 'Commission';
      default:
        return type.replaceAll('_', ' ').split(' ').map((word) {
          if (word.isEmpty) return word;
          return word[0].toUpperCase() + word.substring(1).toLowerCase();
        }).join(' ');
    }
  }
}

