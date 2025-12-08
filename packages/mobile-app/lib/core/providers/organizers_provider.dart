import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../services/organizer_service.dart';

final organizerServiceProvider = Provider<OrganizerService>((ref) => OrganizerService());

class OrganizersState {
  final List<Map<String, dynamic>> topOrganizers;
  final List<Map<String, dynamic>> myEvents;
  final bool isLoading;
  final String? error;

  OrganizersState({
    this.topOrganizers = const [],
    this.myEvents = const [],
    this.isLoading = false,
    this.error,
  });

  OrganizersState copyWith({
    List<Map<String, dynamic>>? topOrganizers,
    List<Map<String, dynamic>>? myEvents,
    bool? isLoading,
    String? error,
  }) {
    return OrganizersState(
      topOrganizers: topOrganizers ?? this.topOrganizers,
      myEvents: myEvents ?? this.myEvents,
      isLoading: isLoading ?? this.isLoading,
      error: error,
    );
  }
}

class OrganizersNotifier extends StateNotifier<OrganizersState> {
  final OrganizerService _organizerService;

  OrganizersNotifier(this._organizerService) : super(OrganizersState());

  Future<void> loadTopOrganizers({int limit = 10}) async {
    state = state.copyWith(isLoading: true, error: null);
    try {
      final organizers = await _organizerService.getTopOrganizers(limit: limit);
      state = state.copyWith(
        topOrganizers: organizers,
        isLoading: false,
      );
    } catch (e) {
      state = state.copyWith(
        isLoading: false,
        error: e.toString(),
      );
    }
  }

  Future<void> loadMyEvents() async {
    state = state.copyWith(isLoading: true, error: null);
    try {
      final events = await _organizerService.getMyEvents();
      state = state.copyWith(
        myEvents: events,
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
    await loadTopOrganizers();
    // Only load my events if user is organizer
    try {
      await loadMyEvents();
    } catch (e) {
      // Ignore error if user is not organizer
    }
  }
}

final organizersProvider = StateNotifierProvider<OrganizersNotifier, OrganizersState>((ref) {
  final organizerService = ref.watch(organizerServiceProvider);
  return OrganizersNotifier(organizerService);
});

