import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../services/points_service.dart';

class PointsState {
  final int points;
  final int lifetimePoints;
  final int expiringSoon;
  final bool isLoading;
  final String? error;
  final List<Map<String, dynamic>> recentTransactions;

  PointsState({
    this.points = 0,
    this.lifetimePoints = 0,
    this.expiringSoon = 0,
    this.isLoading = false,
    this.error,
    this.recentTransactions = const [],
  });

  PointsState copyWith({
    int? points,
    int? lifetimePoints,
    int? expiringSoon,
    bool? isLoading,
    String? error,
    List<Map<String, dynamic>>? recentTransactions,
  }) {
    return PointsState(
      points: points ?? this.points,
      lifetimePoints: lifetimePoints ?? this.lifetimePoints,
      expiringSoon: expiringSoon ?? this.expiringSoon,
      isLoading: isLoading ?? this.isLoading,
      error: error,
      recentTransactions: recentTransactions ?? this.recentTransactions,
    );
  }
}

class PointsNotifier extends StateNotifier<PointsState> {
  final PointsService _pointsService = PointsService();

  PointsNotifier() : super(PointsState()) {
    loadPoints();
  }

  /// Load user points balance
  Future<void> loadPoints() async {
    state = state.copyWith(isLoading: true, error: null);

    try {
      final balance = await _pointsService.getPointsBalance();
      
      // Load recent transactions
      final history = await _pointsService.getPointsHistory(limit: 5);

      state = state.copyWith(
        points: balance['points'] as int? ?? 0,
        lifetimePoints: balance['lifetimePoints'] as int? ?? 0,
        expiringSoon: balance['expiringSoon'] as int? ?? 0,
        recentTransactions: (history['transactions'] as List<dynamic>?)
                ?.map((t) => t as Map<String, dynamic>)
                .toList() ??
            [],
        isLoading: false,
      );
    } catch (e) {
      state = state.copyWith(
        isLoading: false,
        error: e.toString(),
      );
    }
  }

  /// Refresh points balance
  Future<void> refreshPoints() async {
    await loadPoints();
  }

  /// Load points history
  Future<List<Map<String, dynamic>>> loadPointsHistory({
    int limit = 50,
    int offset = 0,
    String? type,
  }) async {
    try {
      final history = await _pointsService.getPointsHistory(
        limit: limit,
        offset: offset,
        type: type,
      );
      return (history['transactions'] as List<dynamic>?)
              ?.map((t) => t as Map<String, dynamic>)
              .toList() ??
          [];
    } catch (e) {
      throw Exception('Failed to load points history: $e');
    }
  }

  /// Spend points
  Future<bool> spendPoints({
    required int points,
    required String description,
  }) async {
    try {
      final result = await _pointsService.spendPoints(
        points: points,
        description: description,
      );

      // Update balance
      final newBalance = result['newBalance'] as int? ?? state.points;
      state = state.copyWith(points: newBalance);

      return true;
    } catch (e) {
      state = state.copyWith(error: e.toString());
      return false;
    }
  }
}

final pointsProvider = StateNotifierProvider<PointsNotifier, PointsState>((ref) {
  return PointsNotifier();
});

