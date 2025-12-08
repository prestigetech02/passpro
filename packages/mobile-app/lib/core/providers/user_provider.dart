import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../services/profile_service.dart';
import '../services/fcm_service.dart';

class UserState {
  final Map<String, dynamic>? user;
  final bool isLoading;
  final String? error;

  UserState({
    this.user,
    this.isLoading = false,
    this.error,
  });

  UserState copyWith({
    Map<String, dynamic>? user,
    bool? isLoading,
    String? error,
  }) {
    return UserState(
      user: user ?? this.user,
      isLoading: isLoading ?? this.isLoading,
      error: error ?? this.error,
    );
  }
}

class UserNotifier extends StateNotifier<UserState> {
  final ProfileService _profileService = ProfileService();

  UserNotifier() : super(UserState()) {
    loadProfile();
  }

  Future<void> loadProfile() async {
    state = state.copyWith(isLoading: true, error: null);
    try {
      final user = await _profileService.getProfile();
      
      // Update FCM token if available
      final fcmService = FCMService();
      final fcmToken = fcmService.getToken();
      if (fcmToken != null && user['fcm_token'] != fcmToken) {
        // Update FCM token in backend
        try {
          await updateProfile(fcmToken: fcmToken);
        } catch (e) {
          // Silently fail - token update is not critical
        }
      }
      
      state = state.copyWith(user: user, isLoading: false);
    } catch (e) {
      state = state.copyWith(
        isLoading: false,
        error: e.toString(),
      );
    }
  }

  Future<void> refreshProfile() async {
    await loadProfile();
  }

  Future<void> updateProfile({
    String? name,
    String? fcmToken,
    String? phone,
    String? street,
    String? town,
    String? country,
    String? stateValue,
    List<String>? interests,
    bool? loginAlertsEnabled,
  }) async {
    try {
      final updatedUser = await _profileService.updateProfile(
        name: name,
        fcmToken: fcmToken,
        phone: phone,
        street: street,
        town: town,
        country: country,
        state: stateValue,
        interests: interests,
        loginAlertsEnabled: loginAlertsEnabled,
      );
      state = state.copyWith(user: updatedUser);
    } catch (e) {
      throw Exception('Failed to update profile: $e');
    }
  }
}

final userProvider = StateNotifierProvider<UserNotifier, UserState>((ref) {
  return UserNotifier();
});

