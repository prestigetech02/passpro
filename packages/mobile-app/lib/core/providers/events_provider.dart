import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../services/event_service.dart';

final eventServiceProvider = Provider<EventService>((ref) => EventService());

class EventsState {
  final List<Map<String, dynamic>> featuredEvents;
  final List<Map<String, dynamic>> upcomingEvents;
  final List<Map<String, dynamic>> popularEvents;
  final bool isLoading;
  final String? error;

  EventsState({
    this.featuredEvents = const [],
    this.upcomingEvents = const [],
    this.popularEvents = const [],
    this.isLoading = false,
    this.error,
  });

  EventsState copyWith({
    List<Map<String, dynamic>>? featuredEvents,
    List<Map<String, dynamic>>? upcomingEvents,
    List<Map<String, dynamic>>? popularEvents,
    bool? isLoading,
    String? error,
  }) {
    return EventsState(
      featuredEvents: featuredEvents ?? this.featuredEvents,
      upcomingEvents: upcomingEvents ?? this.upcomingEvents,
      popularEvents: popularEvents ?? this.popularEvents,
      isLoading: isLoading ?? this.isLoading,
      error: error,
    );
  }
}

class EventsNotifier extends StateNotifier<EventsState> {
  final EventService _eventService;

  EventsNotifier(this._eventService) : super(EventsState());

  Future<void> loadHomeScreenEvents() async {
    state = state.copyWith(isLoading: true, error: null);
    try {
      final featured = await _eventService.getFeaturedEvents(limit: 20);
      final upcoming = await _eventService.getUpcomingEvents(limit: 10);
      final popular = await _eventService.getPopularEvents(limit: 20);

      state = state.copyWith(
        featuredEvents: featured,
        upcomingEvents: upcoming,
        popularEvents: popular,
        isLoading: false,
      );
    } catch (e) {
      state = state.copyWith(
        isLoading: false,
        error: e.toString(),
      );
    }
  }

  Future<void> refresh() async {
    await loadHomeScreenEvents();
  }
}

final eventsProvider = StateNotifierProvider<EventsNotifier, EventsState>((ref) {
  final eventService = ref.watch(eventServiceProvider);
  return EventsNotifier(eventService);
});

