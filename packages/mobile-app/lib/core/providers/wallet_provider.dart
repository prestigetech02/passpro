import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../services/wallet_service.dart';

class WalletState {
  final double balance;
  final List<Map<String, dynamic>> recentTransactions;
  final bool isLoading;
  final bool isLoadingTransactions;
  final String? error;
  final DateTime? lastFetched;

  WalletState({
    this.balance = 0.0,
    this.recentTransactions = const [],
    this.isLoading = false,
    this.isLoadingTransactions = false,
    this.error,
    this.lastFetched,
  });

  WalletState copyWith({
    double? balance,
    List<Map<String, dynamic>>? recentTransactions,
    bool? isLoading,
    bool? isLoadingTransactions,
    String? error,
    DateTime? lastFetched,
    bool clearError = false,
  }) {
    return WalletState(
      balance: balance ?? this.balance,
      recentTransactions: recentTransactions ?? this.recentTransactions,
      isLoading: isLoading ?? this.isLoading,
      isLoadingTransactions: isLoadingTransactions ?? this.isLoadingTransactions,
      error: clearError ? null : (error ?? this.error),
      lastFetched: lastFetched ?? this.lastFetched,
    );
  }

  bool get isCacheStale {
    if (lastFetched == null) return true;
    final now = DateTime.now();
    final difference = now.difference(lastFetched!);
    return difference.inMinutes > 5;
  }
}

class WalletNotifier extends StateNotifier<WalletState> {
  final WalletService _walletService = WalletService();

  WalletNotifier() : super(WalletState());

  Future<void> loadBalance({bool forceRefresh = false}) async {
    if (!forceRefresh && !state.isCacheStale && state.balance > 0) {
      return;
    }

    state = state.copyWith(isLoading: true, error: null);

    try {
      final data = await _walletService.getBalance();
      final balance = (data['balance'] as num?)?.toDouble() ?? 0.0;
      state = state.copyWith(
        balance: balance,
        isLoading: false,
        lastFetched: DateTime.now(),
        clearError: true,
      );
    } catch (e) {
      state = state.copyWith(
        isLoading: false,
        error: e.toString(),
      );
    }
  }

  Future<void> loadRecentTransactions({bool forceRefresh = false}) async {
    if (!forceRefresh && !state.isCacheStale && state.recentTransactions.isNotEmpty) {
      return;
    }

    state = state.copyWith(isLoadingTransactions: true);

    try {
      final transactions = await _walletService.getTransactions(
        limit: 5,
        offset: 0,
      );
      state = state.copyWith(
        recentTransactions: transactions,
        isLoadingTransactions: false,
        lastFetched: DateTime.now(),
      );
    } catch (e) {
      state = state.copyWith(
        isLoadingTransactions: false,
      );
    }
  }

  Future<void> refreshAll() async {
    await Future.wait([
      loadBalance(forceRefresh: true),
      loadRecentTransactions(forceRefresh: true),
    ]);
  }

  void updateBalance(double newBalance) {
    state = state.copyWith(balance: newBalance);
  }
}

final walletProvider = StateNotifierProvider<WalletNotifier, WalletState>((ref) {
  return WalletNotifier();
});
