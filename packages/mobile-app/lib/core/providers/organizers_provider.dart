import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../services/organizer_service.dart';
import 'auth_provider.dart';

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
  final Ref _ref;

  OrganizersNotifier(this._organizerService, this._ref) : super(OrganizersState());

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
    // Check if user is organizer/admin before making the API call
    final authState = _ref.read(authProvider);
    final userRole = authState.user?['role'] as String?;
    
    // Only load events if user is organizer or admin
    if (userRole != 'organizer' && userRole != 'admin') {
      // User is not an organizer, set empty events list
      state = state.copyWith(
        myEvents: [],
        isLoading: false,
      );
      return;
    }

    state = state.copyWith(isLoading: true, error: null);
    try {
      final events = await _organizerService.getMyEvents();
      state = state.copyWith(
        myEvents: events,
        isLoading: false,
      );
    } catch (e) {
      // Handle 403 errors gracefully (expected for non-organizers)
      final errorMessage = e.toString();
      if (errorMessage.contains('403') || errorMessage.contains('Forbidden')) {
        // Expected error for non-organizers - just set empty list
        state = state.copyWith(
          myEvents: [],
          isLoading: false,
          error: null, // Don't set error for expected 403
        );
      } else {
        // Other errors - set error state
        state = state.copyWith(
          isLoading: false,
          error: errorMessage,
        );
      }
    }
  }

  Future<void> refresh() async {
    await loadTopOrganizers();
    // loadMyEvents will check role internally
    await loadMyEvents();
  }
}

final organizersProvider = StateNotifierProvider<OrganizersNotifier, OrganizersState>((ref) {
  final organizerService = ref.watch(organizerServiceProvider);
  return OrganizersNotifier(organizerService, ref);
});

