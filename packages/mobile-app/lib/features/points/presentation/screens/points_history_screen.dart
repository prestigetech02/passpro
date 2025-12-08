import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';
import 'package:mobile_app/core/theme/app_theme.dart';
import 'package:mobile_app/core/providers/points_provider.dart';

class PointsHistoryScreen extends ConsumerStatefulWidget {
  const PointsHistoryScreen({super.key});

  @override
  ConsumerState<PointsHistoryScreen> createState() => _PointsHistoryScreenState();
}

class _PointsHistoryScreenState extends ConsumerState<PointsHistoryScreen> {
  final ScrollController _scrollController = ScrollController();
  List<Map<String, dynamic>> _transactions = [];
  bool _isLoading = false;
  bool _hasMore = true;
  int _currentPage = 1;
  final int _itemsPerPage = 20;
  String? _selectedType;

  @override
  void initState() {
    super.initState();
    _loadTransactions();
    _scrollController.addListener(_onScroll);
  }

  @override
  void dispose() {
    _scrollController.dispose();
    super.dispose();
  }

  void _onScroll() {
    if (_scrollController.position.pixels >=
        _scrollController.position.maxScrollExtent * 0.8) {
      _loadMoreTransactions();
    }
  }

  Future<void> _loadTransactions({bool refresh = false}) async {
    if (_isLoading) return;

    if (refresh) {
      _currentPage = 1;
      _transactions = [];
      _hasMore = true;
    }

    setState(() {
      _isLoading = true;
    });

    try {
      final pointsNotifier = ref.read(pointsProvider.notifier);
      final newTransactions = await pointsNotifier.loadPointsHistory(
        limit: _itemsPerPage,
        offset: (_currentPage - 1) * _itemsPerPage,
        type: _selectedType,
      );

      setState(() {
        _transactions.addAll(newTransactions);
        _hasMore = newTransactions.length == _itemsPerPage;
        _currentPage++;
        _isLoading = false;
      });
    } catch (e) {
      setState(() {
        _isLoading = false;
      });
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Failed to load transactions: $e'),
            backgroundColor: AppTheme.errorColor,
          ),
        );
      }
    }
  }

  Future<void> _loadMoreTransactions() async {
    if (!_hasMore || _isLoading) return;
    await _loadTransactions();
  }

  IconData _getTransactionIcon(String type) {
    switch (type) {
      case 'earned':
        return Icons.add_circle_outline;
      case 'spent':
        return Icons.remove_circle_outline;
      case 'expired':
        return Icons.timer_off_outlined;
      case 'refunded':
        return Icons.refresh_outlined;
      default:
        return Icons.circle_outlined;
    }
  }

  Color _getTransactionColor(String type) {
    switch (type) {
      case 'earned':
        return AppTheme.successColor;
      case 'spent':
        return AppTheme.errorColor;
      case 'expired':
        return AppTheme.textSecondary;
      case 'refunded':
        return AppTheme.primaryColor;
      default:
        return AppTheme.textSecondary;
    }
  }

  String _formatDate(String? dateString) {
    if (dateString == null) return '';
    try {
      final date = DateTime.parse(dateString);
      final now = DateTime.now();
      final difference = now.difference(date);

      if (difference.inDays == 0) {
        return 'Today';
      } else if (difference.inDays == 1) {
        return 'Yesterday';
      } else if (difference.inDays < 7) {
        return '${difference.inDays} days ago';
      } else {
        return DateFormat('MMM d, yyyy').format(date);
      }
    } catch (e) {
      return dateString;
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppTheme.backgroundColor,
      appBar: AppBar(
        backgroundColor: AppTheme.backgroundColor,
        elevation: 0,
        leading: IconButton(
          icon: const Icon(Icons.arrow_back, color: AppTheme.textPrimary),
          onPressed: () => Navigator.pop(context),
        ),
        title: Text(
          'Points History',
          style: AppTheme.heading3.copyWith(color: AppTheme.textPrimary),
        ),
        centerTitle: false,
        actions: [
          PopupMenuButton<String>(
            icon: Icon(Icons.filter_list, color: AppTheme.textPrimary),
            onSelected: (value) {
              setState(() {
                _selectedType = value == 'all' ? null : value;
              });
              _loadTransactions(refresh: true);
            },
            itemBuilder: (context) => [
              const PopupMenuItem(value: 'all', child: Text('All')),
              const PopupMenuItem(value: 'earned', child: Text('Earned')),
              const PopupMenuItem(value: 'spent', child: Text('Spent')),
              const PopupMenuItem(value: 'expired', child: Text('Expired')),
            ],
          ),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: () => _loadTransactions(refresh: true),
        child: _transactions.isEmpty && !_isLoading
            ? Center(
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Icon(
                      Icons.history_outlined,
                      size: 64,
                      color: AppTheme.textSecondary.withOpacity(0.5),
                    ),
                    const SizedBox(height: 16),
                    Text(
                      'No transactions yet',
                      style: AppTheme.bodyLarge.copyWith(
                        color: AppTheme.textSecondary,
                      ),
                    ),
                    const SizedBox(height: 8),
                    Text(
                      'Your points history will appear here',
                      style: AppTheme.bodyMedium.copyWith(
                        color: AppTheme.textSecondary.withOpacity(0.7),
                      ),
                    ),
                  ],
                ),
              )
            : ListView.builder(
                controller: _scrollController,
                padding: const EdgeInsets.all(16),
                itemCount: _transactions.length + (_isLoading ? 1 : 0),
                itemBuilder: (context, index) {
                  if (index == _transactions.length) {
                    return const Center(
                      child: Padding(
                        padding: EdgeInsets.all(16.0),
                        child: CircularProgressIndicator(),
                      ),
                    );
                  }

                  final transaction = _transactions[index];
                  final type = transaction['transaction_type'] as String? ?? 'earned';
                  final points = transaction['points'] as int? ?? 0;
                  final description = transaction['description'] as String? ?? '';
                  final createdAt = transaction['created_at'] as String?;

                  return Container(
                    margin: const EdgeInsets.only(bottom: 12),
                    padding: const EdgeInsets.all(16),
                    decoration: BoxDecoration(
                      color: AppTheme.getCardColor(context),
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(
                        color: AppTheme.getBorderColor(context),
                        width: 1,
                      ),
                    ),
                    child: Row(
                      children: [
                        Container(
                          padding: const EdgeInsets.all(10),
                          decoration: BoxDecoration(
                            color: _getTransactionColor(type).withOpacity(0.1),
                            borderRadius: BorderRadius.circular(10),
                          ),
                          child: Icon(
                            _getTransactionIcon(type),
                            color: _getTransactionColor(type),
                            size: 24,
                          ),
                        ),
                        const SizedBox(width: 16),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                description,
                                style: AppTheme.bodyLarge.copyWith(
                                  fontWeight: FontWeight.w600,
                                  color: AppTheme.textPrimary,
                                ),
                              ),
                              const SizedBox(height: 4),
                              Text(
                                _formatDate(createdAt),
                                style: AppTheme.bodySmall.copyWith(
                                  color: AppTheme.textSecondary,
                                ),
                              ),
                            ],
                          ),
                        ),
                        Text(
                          '${points > 0 ? '+' : ''}$points',
                          style: AppTheme.heading3.copyWith(
                            color: _getTransactionColor(type),
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                      ],
                    ),
                  );
                },
              ),
      ),
    );
  }
}

