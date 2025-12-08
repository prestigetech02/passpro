import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../services/ticket_service.dart';

class TicketsState {
  final Map<String, List<Map<String, dynamic>>> eventTickets; // eventId -> tickets
  final Map<String, bool> isLoading; // eventId -> loading state
  final Map<String, String?> errors; // eventId -> error message
  final Map<String, DateTime?> lastFetched; // eventId -> last fetch time

  TicketsState({
    Map<String, List<Map<String, dynamic>>>? eventTickets,
    Map<String, bool>? isLoading,
    Map<String, String?>? errors,
    Map<String, DateTime?>? lastFetched,
  })  : eventTickets = eventTickets ?? {},
        isLoading = isLoading ?? {},
        errors = errors ?? {},
        lastFetched = lastFetched ?? {};

  TicketsState copyWith({
    Map<String, List<Map<String, dynamic>>>? eventTickets,
    Map<String, bool>? isLoading,
    Map<String, String?>? errors,
    Map<String, DateTime?>? lastFetched,
    String? eventId,
    bool? clearError,
  }) {
    final newEventTickets = eventTickets ?? this.eventTickets;
    final newIsLoading = isLoading ?? this.isLoading;
    final newErrors = errors ?? this.errors;
    final newLastFetched = lastFetched ?? this.lastFetched;

    // If eventId is provided, update only that event's state
    if (eventId != null) {
      final updatedEventTickets = Map<String, List<Map<String, dynamic>>>.from(newEventTickets);
      final updatedIsLoading = Map<String, bool>.from(newIsLoading);
      final updatedErrors = Map<String, String?>.from(newErrors);
      final updatedLastFetched = Map<String, DateTime?>.from(newLastFetched);

      if (eventTickets != null && eventTickets.containsKey(eventId)) {
        updatedEventTickets[eventId] = eventTickets[eventId]!;
      }
      if (isLoading != null && isLoading.containsKey(eventId)) {
        updatedIsLoading[eventId] = isLoading[eventId]!;
      }
      if (errors != null && errors.containsKey(eventId)) {
        updatedErrors[eventId] = clearError == true ? null : (errors[eventId] ?? newErrors[eventId]);
      }
      if (lastFetched != null && lastFetched.containsKey(eventId)) {
        updatedLastFetched[eventId] = lastFetched[eventId];
      }

      return TicketsState(
        eventTickets: updatedEventTickets,
        isLoading: updatedIsLoading,
        errors: updatedErrors,
        lastFetched: updatedLastFetched,
      );
    }

    return TicketsState(
      eventTickets: newEventTickets,
      isLoading: newIsLoading,
      errors: newErrors,
      lastFetched: newLastFetched,
    );
  }

  bool isCacheStale(String eventId) {
    final fetched = lastFetched[eventId];
    if (fetched == null) return true;
    final now = DateTime.now();
    final difference = now.difference(fetched);
    return difference.inMinutes > 5; // Cache expires after 5 minutes
  }

  List<Map<String, dynamic>> getTicketsForEvent(String eventId) {
    return eventTickets[eventId] ?? [];
  }

  bool isLoadingForEvent(String eventId) {
    return isLoading[eventId] ?? false;
  }

  String? getErrorForEvent(String eventId) {
    return errors[eventId];
  }
}

class TicketsNotifier extends StateNotifier<TicketsState> {
  final TicketService _ticketService;

  TicketsNotifier(this._ticketService) : super(TicketsState());

  Future<void> loadEventTickets(String eventId, {bool isRefresh = false}) async {
    // Don't load if already loading and not a refresh
    if (state.isLoadingForEvent(eventId) && !isRefresh) return;

    // Use cache if available and not stale (unless refreshing)
    if (!isRefresh && !state.isCacheStale(eventId) && state.getTicketsForEvent(eventId).isNotEmpty) {
      // Cache is valid, but refresh in background
      _refreshInBackground(eventId);
      return;
    }

    // Update loading state
    state = state.copyWith(
      eventId: eventId,
      isLoading: {eventId: true},
      errors: {eventId: null},
      clearError: true,
    );

    try {
      final tickets = await _ticketService.getEventTickets(eventId);

      state = state.copyWith(
        eventId: eventId,
        eventTickets: {eventId: tickets},
        isLoading: {eventId: false},
        lastFetched: {eventId: DateTime.now()},
        clearError: true,
      );
    } catch (e) {
      state = state.copyWith(
        eventId: eventId,
        isLoading: {eventId: false},
        errors: {eventId: e.toString()},
      );
    }
  }

  /// Refresh tickets in background without blocking UI
  Future<void> _refreshInBackground(String eventId) async {
    try {
      final tickets = await _ticketService.getEventTickets(eventId);
      state = state.copyWith(
        eventId: eventId,
        eventTickets: {eventId: tickets},
        lastFetched: {eventId: DateTime.now()},
        clearError: true,
      );
    } catch (e) {
      // Silently fail background refresh - don't update error state
      // to avoid overwriting valid cached data
      print('Background refresh failed for event $eventId: $e');
    }
  }

  Future<void> refresh(String eventId) async {
    await loadEventTickets(eventId, isRefresh: true);
  }

  /// Preload tickets for an event (useful for navigation)
  Future<void> preloadTickets(String eventId) async {
    if (state.getTicketsForEvent(eventId).isEmpty || state.isCacheStale(eventId)) {
      await loadEventTickets(eventId);
    } else {
      // Cache is valid, refresh in background
      _refreshInBackground(eventId);
    }
  }
}

final ticketsProvider = StateNotifierProvider<TicketsNotifier, TicketsState>((ref) {
  return TicketsNotifier(TicketService());
});
