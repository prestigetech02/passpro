import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../services/profile_service.dart';

class TransactionState {
  final List<Map<String, dynamic>> transactions;
  final bool isLoading;
  final bool isRefreshing;
  final String? error;
  final String? selectedFilter;
  final DateTime? lastFetched;

  TransactionState({
    this.transactions = const [],
    this.isLoading = false,
    this.isRefreshing = false,
    this.error,
    this.selectedFilter,
    this.lastFetched,
  });

  TransactionState copyWith({
    List<Map<String, dynamic>>? transactions,
    bool? isLoading,
    bool? isRefreshing,
    String? error,
    String? selectedFilter,
    DateTime? lastFetched,
    bool clearError = false,
  }) {
    return TransactionState(
      transactions: transactions ?? this.transactions,
      isLoading: isLoading ?? this.isLoading,
      isRefreshing: isRefreshing ?? this.isRefreshing,
      error: clearError ? null : (error ?? this.error),
      selectedFilter: selectedFilter ?? this.selectedFilter,
      lastFetched: lastFetched ?? this.lastFetched,
    );
  }

  // Check if cache is stale (older than 5 minutes)
  bool get isCacheStale {
    if (lastFetched == null) return true;
    final now = DateTime.now();
    final difference = now.difference(lastFetched!);
    return difference.inMinutes > 5;
  }

  // Get filtered transactions
  List<Map<String, dynamic>> get filteredTransactions {
    if (selectedFilter == null || selectedFilter == 'All') {
      return transactions;
    }
    return transactions
        .where((txn) => txn['status'].toString().toLowerCase() == selectedFilter!.toLowerCase())
        .toList();
  }
}

class TransactionNotifier extends StateNotifier<TransactionState> {
  final ProfileService _profileService = ProfileService();

  TransactionNotifier() : super(TransactionState());

  /// Load transactions - shows cached data immediately, then fetches fresh data
  Future<void> loadTransactions({String? filter, bool forceRefresh = false}) async {
    // If we have cached data and not forcing refresh, show it immediately
    if (state.transactions.isNotEmpty && !forceRefresh && !state.isCacheStale) {
      // Update filter if changed
      if (filter != null && filter != state.selectedFilter) {
        state = state.copyWith(selectedFilter: filter);
      }
      // Fetch fresh data in background
      _fetchTransactionsInBackground(filter);
      return;
    }

    // Show loading only if no cached data
    if (state.transactions.isEmpty || forceRefresh) {
      state = state.copyWith(
        isLoading: state.transactions.isEmpty,
        isRefreshing: state.transactions.isNotEmpty,
        error: null,
        selectedFilter: filter ?? state.selectedFilter,
      );
    } else {
      // Update filter and fetch in background
      state = state.copyWith(selectedFilter: filter ?? state.selectedFilter);
      _fetchTransactionsInBackground(filter);
      return;
    }

    await _fetchTransactions(filter);
  }

  /// Fetch transactions in background (doesn't show loading)
  Future<void> _fetchTransactionsInBackground(String? filter) async {
    try {
      final transactions = await _fetchTransactionsData(filter);
      state = state.copyWith(
        transactions: transactions,
        isLoading: false,
        isRefreshing: false,
        lastFetched: DateTime.now(),
        clearError: true,
      );
    } catch (e) {
      // Silently fail in background - keep showing cached data
      // Only update error if we don't have cached data
      if (state.transactions.isEmpty) {
        state = state.copyWith(
          error: e.toString(),
          isLoading: false,
          isRefreshing: false,
        );
      }
    }
  }

  /// Fetch transactions (shows loading)
  Future<void> _fetchTransactions(String? filter) async {
    try {
      final transactions = await _fetchTransactionsData(filter);
      state = state.copyWith(
        transactions: transactions,
        isLoading: false,
        isRefreshing: false,
        lastFetched: DateTime.now(),
        clearError: true,
      );
    } catch (e) {
      state = state.copyWith(
        error: e.toString(),
        isLoading: false,
        isRefreshing: false,
      );
    }
  }

  /// Refresh transactions (force fetch)
  Future<void> refreshTransactions() async {
    state = state.copyWith(isRefreshing: true, error: null);
    await _fetchTransactions(state.selectedFilter);
  }

  /// Fetch and map transaction data
  Future<List<Map<String, dynamic>>> _fetchTransactionsData(String? filter) async {
    // Map frontend filter to backend status
    String? statusFilter;
    if (filter == 'Completed') {
      statusFilter = 'success';
    } else if (filter == 'Pending') {
      statusFilter = 'pending';
    } else if (filter == 'Failed') {
      statusFilter = 'failed';
    }

    final response = await _profileService.getTransactions(
      status: statusFilter,
      limit: 100,
      offset: 0,
    );

    final List<dynamic> transactionsData = response['data'] as List<dynamic>;
    return transactionsData.map((txn) => _mapBackendToFrontend(txn)).toList();
  }

  /// Map backend transaction to frontend format
  Map<String, dynamic> _mapBackendToFrontend(Map<String, dynamic> backendTxn) {
    // Map status: success -> completed, pending -> pending, failed -> failed, refunded -> completed
    String frontendStatus = 'pending';
    switch (backendTxn['status']?.toString().toLowerCase()) {
      case 'success':
        frontendStatus = 'completed';
        break;
      case 'pending':
        frontendStatus = 'pending';
        break;
      case 'failed':
        frontendStatus = 'failed';
        break;
      case 'refunded':
        frontendStatus = 'completed';
        break;
    }

    // Extract event info from metadata
    final metadata = backendTxn['metadata'] as Map<String, dynamic>?;
    String eventName = 'Event Purchase';
    int ticketCount = 1;
    
    if (metadata != null) {
      // Try to get event name from metadata
      if (metadata['eventName'] != null) {
        eventName = metadata['eventName'].toString();
      } else if (metadata['eventTitle'] != null) {
        eventName = metadata['eventTitle'].toString();
      }
      
      // Calculate ticket count from ticketSelections
      if (metadata['ticketSelections'] != null) {
        final selections = metadata['ticketSelections'] as List<dynamic>?;
        if (selections != null) {
          ticketCount = selections.fold<int>(
            0,
            (sum, selection) {
              final qtyValue = selection['quantity'];
              int qty = 0;
              if (qtyValue != null) {
                if (qtyValue is num) {
                  qty = qtyValue.toInt();
                } else if (qtyValue is String) {
                  qty = int.tryParse(qtyValue) ?? 0;
                }
              }
              return sum + qty;
            },
          );
        }
      } else if (metadata['quantity'] != null) {
        final qtyValue = metadata['quantity'];
        if (qtyValue != null) {
          if (qtyValue is num) {
            ticketCount = qtyValue.toInt();
          } else if (qtyValue is String) {
            ticketCount = int.tryParse(qtyValue) ?? 1;
          }
        }
      }
    }

    // Get payment method from provider
    String paymentMethod = 'Card';
    if (backendTxn['provider'] != null) {
      final provider = backendTxn['provider'].toString().toLowerCase();
      if (provider == 'flutterwave') {
        paymentMethod = 'Flutterwave';
      } else if (provider == 'paystack') {
        paymentMethod = 'Paystack';
      }
    }

    // Use reference as transaction ID, fallback to id
    String transactionId = backendTxn['reference']?.toString() ?? 
                          backendTxn['transaction_id']?.toString() ?? 
                          backendTxn['id']?.toString() ?? 
                          'N/A';

    // Handle amount conversion - could be string, int, double, or null
    final amountValue = backendTxn['amount'];
    double amount = 0.0;
    if (amountValue != null) {
      if (amountValue is num) {
        amount = amountValue.toDouble();
      } else if (amountValue is String) {
        amount = double.tryParse(amountValue) ?? 0.0;
      }
    }

    return {
      'id': backendTxn['id']?.toString() ?? '',
      'eventName': eventName,
      'date': DateTime.parse(backendTxn['created_at']?.toString() ?? DateTime.now().toIso8601String()),
      'amount': amount,
      'status': frontendStatus,
      'ticketCount': ticketCount,
      'transactionId': transactionId,
      'paymentMethod': paymentMethod,
      'currency': backendTxn['currency']?.toString() ?? 'NGN',
      'reference': backendTxn['reference']?.toString() ?? '',
      'provider': backendTxn['provider']?.toString() ?? '',
      'metadata': metadata,
    };
  }
}

final transactionProvider = StateNotifierProvider<TransactionNotifier, TransactionState>((ref) {
  return TransactionNotifier();
});

