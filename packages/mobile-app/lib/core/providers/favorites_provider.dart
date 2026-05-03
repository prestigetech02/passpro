import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../services/bookmark_service.dart';
import '../utils/event_mapper.dart';

class FavoritesState {
  final List<Map<String, dynamic>> favoriteEvents;
  final bool isLoading;
  final String? error;
  final DateTime? lastFetched;

  FavoritesState({
    this.favoriteEvents = const [],
    this.isLoading = false,
    this.error,
    this.lastFetched,
  });

  FavoritesState copyWith({
    List<Map<String, dynamic>>? favoriteEvents,
    bool? isLoading,
    String? error,
    DateTime? lastFetched,
    bool clearError = false,
  }) {
    return FavoritesState(
      favoriteEvents: favoriteEvents ?? this.favoriteEvents,
      isLoading: isLoading ?? this.isLoading,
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

class FavoritesNotifier extends StateNotifier<FavoritesState> {
  final BookmarkService _bookmarkService = BookmarkService();

  FavoritesNotifier() : super(FavoritesState());

  Future<void> loadFavorites({bool forceRefresh = false}) async {
    if (!forceRefresh && !state.isCacheStale && state.favoriteEvents.isNotEmpty) {
      return;
    }

    state = state.copyWith(isLoading: true, error: null);

    try {
      final events = await _bookmarkService.getBookmarkedEvents();
      final mappedEvents = events.map((event) => EventMapper.mapToUpcomingEvent(event)).toList();
      state = state.copyWith(
        favoriteEvents: mappedEvents,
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

  Future<void> refreshFavorites() async {
    await loadFavorites(forceRefresh: true);
  }

  void removeFavorite(String eventId) {
    final updatedEvents = state.favoriteEvents.where((event) => event['id'] != eventId).toList();
    state = state.copyWith(favoriteEvents: updatedEvents);
  }

  void addFavorite(Map<String, dynamic> event) {
    final updatedEvents = [...state.favoriteEvents, event];
    state = state.copyWith(favoriteEvents: updatedEvents);
  }
}

final favoritesProvider = StateNotifierProvider<FavoritesNotifier, FavoritesState>((ref) {
  return FavoritesNotifier();
});
