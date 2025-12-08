import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile_app/core/theme/app_theme.dart';
import 'package:intl/intl.dart';
import 'package:mobile_app/core/providers/transaction_provider.dart';
import 'package:mobile_app/shared/widgets/transaction_receipt_bottom_sheet.dart';

class TransactionHistoryScreen extends ConsumerStatefulWidget {
  const TransactionHistoryScreen({super.key});

  @override
  ConsumerState<TransactionHistoryScreen> createState() => _TransactionHistoryScreenState();
}

class _TransactionHistoryScreenState extends ConsumerState<TransactionHistoryScreen> {
  String _selectedFilter = 'All'; // All, Completed, Pending, Failed
  bool _hasLoaded = false;

  @override
  void initState() {
    super.initState();
  }

  void _onFilterChanged(String filter) {
    setState(() {
      _selectedFilter = filter;
    });
    // Load with new filter - will use cache if available
    ref.read(transactionProvider.notifier).loadTransactions(filter: filter);
  }

  Future<void> _refreshTransactions() async {
    // Force refresh - bypasses cache
    await ref.read(transactionProvider.notifier).refreshTransactions();
  }

  Color _getStatusColor(String status) {
    switch (status.toLowerCase()) {
      case 'completed':
        return AppTheme.successColor;
      case 'pending':
        return AppTheme.warningColor;
      case 'failed':
        return AppTheme.errorColor;
      default:
        return AppTheme.textSecondary;
    }
  }

  String _getStatusLabel(String status) {
    switch (status.toLowerCase()) {
      case 'completed':
        return 'Completed';
      case 'pending':
        return 'Pending';
      case 'failed':
        return 'Failed';
      default:
        return status;
    }
  }

  double _getAmount(dynamic amountValue) {
    if (amountValue == null) return 0.0;
    if (amountValue is num) {
      return amountValue.toDouble();
    } else if (amountValue is String) {
      return double.tryParse(amountValue) ?? 0.0;
    }
    return 0.0;
  }

  int _getTicketCount(dynamic ticketCountValue) {
    if (ticketCountValue == null) return 1;
    if (ticketCountValue is num) {
      return ticketCountValue.toInt();
    } else if (ticketCountValue is String) {
      return int.tryParse(ticketCountValue) ?? 1;
    }
    return 1;
  }

  @override
  Widget build(BuildContext context) {
    final transactionState = ref.watch(transactionProvider);
    final filteredTransactions = transactionState.filteredTransactions;
    final transactionNotifier = ref.read(transactionProvider.notifier);
    
    // Load transactions on first build - use Future.microtask to ensure ref is ready
    if (!_hasLoaded) {
      _hasLoaded = true;
      Future.microtask(() {
        if (mounted) {
          transactionNotifier.loadTransactions();
        }
      });
    }
    
    return Scaffold(
      backgroundColor: const Color(0xFFF5F5F5),
      appBar: AppBar(
        backgroundColor: Colors.white,
        elevation: 0,
        leading: IconButton(
          icon: const Icon(Icons.arrow_back, color: AppTheme.textPrimary),
          onPressed: () => Navigator.pop(context),
        ),
        title: Text(
          'Transaction History',
          style: AppTheme.heading3.copyWith(
            color: AppTheme.textPrimary,
            fontWeight: FontWeight.bold,
          ),
        ),
      ),
      body: Column(
        children: [
          // Filter Chips
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 16),
            child: SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: Row(
                children: ['All', 'Completed', 'Pending', 'Failed'].map((filter) {
                  final isSelected = _selectedFilter == filter;
                  return Padding(
                    padding: const EdgeInsets.only(right: 8),
                    child: FilterChip(
                      label: Text(filter),
                      selected: isSelected,
                      onSelected: (selected) {
                        _onFilterChanged(filter);
                      },
                      selectedColor: AppTheme.primaryColor,
                      checkmarkColor: Colors.white,
                      labelStyle: AppTheme.bodyMedium.copyWith(
                        color: isSelected ? Colors.white : AppTheme.textSecondary,
                        fontWeight: isSelected ? FontWeight.w600 : FontWeight.normal,
                      ),
                      backgroundColor: Colors.white,
                      side: BorderSide.none,
                      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                    ),
                  );
                }).toList(),
              ),
            ),
          ),
          // Transactions List
          Expanded(
            child: transactionState.isLoading && transactionState.transactions.isEmpty
                ? const Center(
                    child: CircularProgressIndicator(),
                  )
                : transactionState.error != null && transactionState.transactions.isEmpty
                    ? Center(
                        child: Column(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            Icon(
                              Icons.error_outline,
                              size: 64,
                              color: AppTheme.errorColor,
                            ),
                            const SizedBox(height: 16),
                            Text(
                              'Failed to load transactions',
                              style: AppTheme.bodyLarge.copyWith(
                                color: AppTheme.textSecondary,
                              ),
                            ),
                            const SizedBox(height: 8),
                            Text(
                              transactionState.error!,
                              style: AppTheme.bodySmall.copyWith(
                                color: AppTheme.textSecondary,
                              ),
                              textAlign: TextAlign.center,
                            ),
                            const SizedBox(height: 16),
                            ElevatedButton(
                              onPressed: () => ref.read(transactionProvider.notifier).loadTransactions(forceRefresh: true),
                              style: ElevatedButton.styleFrom(
                                backgroundColor: AppTheme.primaryColor,
                              ),
                              child: const Text('Retry'),
                            ),
                          ],
                        ),
                      )
                    : filteredTransactions.isEmpty
                        ? Center(
                            child: Column(
                              mainAxisAlignment: MainAxisAlignment.center,
                              children: [
                                Icon(
                                  Icons.receipt_long_outlined,
                                  size: 64,
                                  color: AppTheme.textSecondary.withOpacity(0.5),
                                ),
                                const SizedBox(height: 16),
                                Text(
                                  'No transactions found',
                                  style: AppTheme.bodyLarge.copyWith(
                                    color: AppTheme.textSecondary,
                                  ),
                                ),
                              ],
                            ),
                          )
                        : RefreshIndicator(
                            onRefresh: _refreshTransactions,
                            child: Stack(
                              children: [
                                ListView.builder(
                                  padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 8),
                                  itemCount: filteredTransactions.length,
                                  itemBuilder: (context, index) {
                                    final transaction = filteredTransactions[index];
                                    return _buildTransactionCard(transaction);
                                  },
                                ),
                                // Show subtle loading indicator at top when refreshing
                                if (transactionState.isRefreshing)
                                  Positioned(
                                    top: 0,
                                    left: 0,
                                    right: 0,
                                    child: Container(
                                      height: 3,
                                      child: LinearProgressIndicator(
                                        backgroundColor: Colors.transparent,
                                        valueColor: AlwaysStoppedAnimation<Color>(
                                          AppTheme.primaryColor,
                                        ),
                                      ),
                                    ),
                                  ),
                              ],
                            ),
                          ),
          ),
        ],
      ),
    );
  }

  Widget _buildTransactionCard(Map<String, dynamic> transaction) {
    final dateFormat = DateFormat('MMM dd, yyyy • hh:mm a');
    final status = transaction['status'] as String;
    final statusColor = _getStatusColor(status);
    final statusLabel = _getStatusLabel(status);

    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
      ),
      child: InkWell(
        onTap: () {
          // Convert transaction format to match receipt component
          // Safely extract values with type checking
          final amountValue = transaction['amount'];
          double amount = 0.0;
          if (amountValue != null) {
            if (amountValue is num) {
              amount = amountValue.toDouble();
            } else if (amountValue is String) {
              amount = double.tryParse(amountValue) ?? 0.0;
            }
          }

          final ticketCountValue = transaction['ticketCount'];
          int quantity = 1;
          if (ticketCountValue != null) {
            if (ticketCountValue is num) {
              quantity = ticketCountValue.toInt();
            } else if (ticketCountValue is String) {
              quantity = int.tryParse(ticketCountValue) ?? 1;
            }
          }

          final receiptTransaction = {
            'type': 'ticket',
            'status': transaction['status']?.toString() ?? 'pending',
            'amount': amount,
            'event_name': transaction['eventName']?.toString() ?? 'Event Purchase',
            'ticket_type': 'General', // Default, can be enhanced
            'quantity': quantity,
            'created_at': (transaction['date'] as DateTime?)?.toIso8601String() ?? DateTime.now().toIso8601String(),
            'payment_method': transaction['paymentMethod']?.toString() ?? 'Card',
            'transaction_id': transaction['transactionId']?.toString() ?? '',
            'id': transaction['transactionId']?.toString() ?? '',
          };
          
          TransactionReceiptBottomSheet.show(
            context: context,
            transaction: receiptTransaction,
            transactionCategory: 'ticket',
          );
        },
        borderRadius: BorderRadius.circular(16),
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          transaction['eventName'] as String,
                          style: AppTheme.bodyLarge.copyWith(
                            fontWeight: FontWeight.w600,
                            color: AppTheme.textPrimary,
                            fontSize: 16,
                          ),
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                        ),
                        const SizedBox(height: 4),
                        Text(
                          dateFormat.format(transaction['date'] as DateTime),
                          style: AppTheme.bodySmall.copyWith(
                            color: AppTheme.textSecondary,
                          ),
                        ),
                      ],
                    ),
                  ),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                    decoration: BoxDecoration(
                      color: statusColor.withOpacity(0.1),
                      borderRadius: BorderRadius.circular(8),
                    ),
                    child: Text(
                      statusLabel,
                      style: AppTheme.bodySmall.copyWith(
                        color: statusColor,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              Divider(
                color: AppTheme.borderColor.withOpacity(0.5),
                height: 1,
              ),
              const SizedBox(height: 12),
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Amount',
                        style: AppTheme.bodySmall.copyWith(
                          color: AppTheme.textSecondary,
                        ),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        '₦${_getAmount(transaction['amount']).toStringAsFixed(2)}',
                        style: AppTheme.heading3.copyWith(
                          color: AppTheme.textPrimary,
                          fontWeight: FontWeight.bold,
                          fontSize: 16,
                        ),
                      ),
                    ],
                  ),
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.end,
                    children: [
                      Text(
                        'Tickets',
                        style: AppTheme.bodySmall.copyWith(
                          color: AppTheme.textSecondary,
                        ),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        '${_getTicketCount(transaction['ticketCount'])}',
                        style: AppTheme.bodyLarge.copyWith(
                          color: AppTheme.textPrimary,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ],
                  ),
                ],
              ),
              const SizedBox(height: 12),
              Row(
                children: [
                  Icon(
                    Icons.credit_card_outlined,
                    size: 16,
                    color: AppTheme.textSecondary,
                  ),
                  const SizedBox(width: 6),
                  Text(
                    transaction['paymentMethod'] as String,
                    style: AppTheme.bodySmall.copyWith(
                      color: AppTheme.textSecondary,
                    ),
                  ),
                  const Spacer(),
                  Text(
                    transaction['transactionId'] as String,
                    style: AppTheme.bodySmall.copyWith(
                      color: AppTheme.textSecondary,
                      fontFamily: 'monospace',
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

