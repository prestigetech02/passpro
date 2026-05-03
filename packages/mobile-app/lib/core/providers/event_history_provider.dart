import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../services/profile_service.dart';

class EventHistoryState {
  final List<Map<String, dynamic>> events;
  final bool isLoading;
  final bool isRefreshing;
  final String? error;
  final DateTime? lastFetched;

  EventHistoryState({
    this.events = const [],
    this.isLoading = false,
    this.isRefreshing = false,
    this.error,
    this.lastFetched,
  });

  EventHistoryState copyWith({
    List<Map<String, dynamic>>? events,
    bool? isLoading,
    bool? isRefreshing,
    String? error,
    DateTime? lastFetched,
    bool clearError = false,
  }) {
    return EventHistoryState(
      events: events ?? this.events,
      isLoading: isLoading ?? this.isLoading,
      isRefreshing: isRefreshing ?? this.isRefreshing,
      error: clearError ? null : (error ?? this.error),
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
}

class EventHistoryNotifier extends StateNotifier<EventHistoryState> {
  final ProfileService _profileService = ProfileService();

  EventHistoryNotifier() : super(EventHistoryState());

  /// Load event history - shows cached data immediately, then fetches fresh data
  Future<void> loadEventHistory({bool forceRefresh = false}) async {
    // If we have cached data and not forcing refresh, show it immediately
    if (state.events.isNotEmpty && !forceRefresh && !state.isCacheStale) {
      // Fetch fresh data in background
      _fetchEventsInBackground();
      return;
    }

    // Show loading only if no cached data
    if (state.events.isEmpty || forceRefresh) {
      state = state.copyWith(
        isLoading: state.events.isEmpty,
        isRefreshing: state.events.isNotEmpty,
        error: null,
      );
    } else {
      // Fetch in background
      _fetchEventsInBackground();
      return;
    }

    await _fetchEvents();
  }

  /// Fetch events in background (doesn't show loading)
  Future<void> _fetchEventsInBackground() async {
    try {
      final events = await _fetchEventsData();
      state = state.copyWith(
        events: events,
        isLoading: false,
        isRefreshing: false,
        lastFetched: DateTime.now(),
        clearError: true,
      );
    } catch (e) {
      // Silently fail in background - keep showing cached data
      // Only update error if we don't have cached data
      if (state.events.isEmpty) {
        state = state.copyWith(
          error: e.toString(),
          isLoading: false,
          isRefreshing: false,
        );
      }
    }
  }

  /// Fetch events (shows loading)
  Future<void> _fetchEvents() async {
    try {
      final events = await _fetchEventsData();
      state = state.copyWith(
        events: events,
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

  /// Refresh event history (force fetch)
  Future<void> refreshEventHistory() async {
    state = state.copyWith(isRefreshing: true, error: null);
    await _fetchEvents();
  }

  /// Fetch and map event data
  Future<List<Map<String, dynamic>>> _fetchEventsData() async {
    final response = await _profileService.getEventHistory(
      limit: 100,
      offset: 0,
    );

    final List<dynamic> eventsData = response['data'] as List<dynamic>;
    return eventsData.map((event) => _mapBackendToFrontend(event)).toList();
  }

  /// Map backend event to frontend format
  Map<String, dynamic> _mapBackendToFrontend(Map<String, dynamic> backendEvent) {
    // Parse dates safely
    DateTime eventStartDate;
    if (backendEvent['start_date'] != null) {
      try {
        final startDateValue = backendEvent['start_date'];
        eventStartDate = startDateValue is DateTime
            ? startDateValue
            : DateTime.parse(startDateValue.toString());
      } catch (e) {
        eventStartDate = DateTime.now();
      }
    } else {
      eventStartDate = DateTime.now();
    }

    // Get location string
    String locationString = '';
    if (backendEvent['location'] != null) {
      final location = backendEvent['location'] as Map<String, dynamic>?;
      if (location != null) {
        final parts = <String>[];
        if (location['city'] != null) parts.add(location['city'].toString());
        if (location['state'] != null) parts.add(location['state'].toString());
        if (location['country'] != null) parts.add(location['country'].toString());
        locationString = parts.join(', ');
      }
    }
    
    // Fallback to venue if location is empty
    if (locationString.isEmpty) {
      locationString = backendEvent['venue']?.toString() ?? 'Location TBA';
    }

    return {
      'id': backendEvent['id']?.toString() ?? '',
      'title': backendEvent['title']?.toString() ?? 'Event',
      'image': backendEvent['cover_image_url']?.toString() ?? '',
      'date': eventStartDate,
      'venue': backendEvent['venue']?.toString() ?? '',
      'location': locationString,
      'ticketCount': _parseInt(backendEvent['tickets_purchased']) ?? 0,
      'status': 'attended', // All events in history are attended
      'rating': 0, // TODO: Get from ratings API when available
      'totalSpent': _parseDouble(backendEvent['total_spent']) ?? 0.0,
      'categoryName': backendEvent['category_name']?.toString() ?? '',
      'description': backendEvent['description']?.toString() ?? '',
      'endDate': _parseDateTime(backendEvent['end_date']),
      // Keep original data for details screen
      'originalData': backendEvent,
    };
  }

  /// Safely parse DateTime from various formats
  DateTime? _parseDateTime(dynamic dateValue) {
    if (dateValue == null) return null;
    if (dateValue is DateTime) return dateValue;
    try {
      return DateTime.parse(dateValue.toString());
    } catch (e) {
      return null;
    }
  }

  /// Safely parse integer from various formats (int, double, string)
  int? _parseInt(dynamic value) {
    if (value == null) return null;
    if (value is int) return value;
    if (value is num) return value.toInt();
    if (value is String) return int.tryParse(value);
    return null;
  }

  /// Safely parse double from various formats (int, double, string)
  double? _parseDouble(dynamic value) {
    if (value == null) return null;
    if (value is double) return value;
    if (value is num) return value.toDouble();
    if (value is String) return double.tryParse(value);
    return null;
  }
}

final eventHistoryProvider = StateNotifierProvider<EventHistoryNotifier, EventHistoryState>((ref) {
  return EventHistoryNotifier();
});

