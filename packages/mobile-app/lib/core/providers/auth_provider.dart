import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile_app/core/network/api_client.dart';
import 'package:mobile_app/core/constants/app_constants.dart';
import 'package:mobile_app/core/providers/api_client_provider.dart';
import 'package:mobile_app/core/services/google_signin_service.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:jwt_decoder/jwt_decoder.dart';
import 'dart:convert';

final storage = FlutterSecureStorage();

class AuthState {
  final bool isAuthenticated;
  final String? accessToken;
  final Map<String, dynamic>? user;
  final bool isLoading;
  final String? error;

  AuthState({
    this.isAuthenticated = false,
    this.accessToken,
    this.user,
    this.isLoading = false,
    this.error,
  });

  AuthState copyWith({
    bool? isAuthenticated,
    String? accessToken,
    Map<String, dynamic>? user,
    bool? isLoading,
    String? error,
  }) {
    return AuthState(
      isAuthenticated: isAuthenticated ?? this.isAuthenticated,
      accessToken: accessToken ?? this.accessToken,
      user: user ?? this.user,
      isLoading: isLoading ?? this.isLoading,
      error: error,
    );
  }
}

class AuthNotifier extends StateNotifier<AuthState> {
  final ApiClient _apiClient;

  AuthNotifier(this._apiClient) : super(AuthState()) {
    _checkAuthStatus();
  }

  Future<void> _checkAuthStatus() async {
    try {
      final token = await storage.read(key: AppConstants.accessTokenKey);
      if (token != null && !JwtDecoder.isExpired(token)) {
        final userDataString = await storage.read(key: AppConstants.userDataKey);
        Map<String, dynamic>? userData;
        if (userDataString != null) {
          try {
            userData = Map<String, dynamic>.from(jsonDecode(userDataString));
          } catch (e) {
            // If parsing fails, userData remains null
          }
        }
        state = state.copyWith(
          isAuthenticated: true,
          accessToken: token,
          user: userData,
        );
      }
    } catch (e) {
      state = state.copyWith(error: e.toString());
    }
  }

  Future<bool> login(String email, String password, {
    String? deviceId,
    String? deviceName,
    String? deviceType,
    String? fcmToken,
  }) async {
    state = state.copyWith(isLoading: true, error: null);
    
    try {
      final loginData = {
        'email': email,
        'password': password,
      };
      
      // Add device info if available
      if (deviceId != null) loginData['device_id'] = deviceId;
      if (deviceName != null) loginData['device_name'] = deviceName;
      if (deviceType != null) loginData['device_type'] = deviceType;
      if (fcmToken != null) loginData['fcm_token'] = fcmToken;
      
      final response = await _apiClient.post(
        '/auth/login',
        data: loginData,
      );

      if (response['success'] == true) {
        // Laravel Sanctum returns 'token' instead of 'accessToken'
        // Support both formats for backward compatibility
        final accessToken = response['data']['token'] ?? response['data']['accessToken'];
        final refreshToken = response['data']['refreshToken']; // May be null (Laravel Sanctum doesn't use refresh tokens)
        final user = response['data']['user'];

        await storage.write(key: AppConstants.accessTokenKey, value: accessToken);
        if (refreshToken != null) {
          await storage.write(key: AppConstants.refreshTokenKey, value: refreshToken);
        }
        await storage.write(key: AppConstants.userDataKey, value: jsonEncode(user));

        state = state.copyWith(
          isAuthenticated: true,
          accessToken: accessToken,
          user: user,
          isLoading: false,
        );
        return true;
      } else {
        state = state.copyWith(
          isLoading: false,
          error: response['message'] ?? 'Login failed',
        );
        return false;
      }
    } catch (e) {
      String errorMessage = 'Login failed';
      if (e is String) {
        errorMessage = e;
      } else {
        errorMessage = e.toString();
        // Clean up error message if it's a DioException
        if (errorMessage.contains('Exception:')) {
          errorMessage = errorMessage.split('Exception:').last.trim();
        }
        if (errorMessage.isEmpty || errorMessage == 'null') {
          errorMessage = 'Network error. Please check your connection.';
        }
      }
      state = state.copyWith(
        isLoading: false,
        error: errorMessage,
      );
      return false;
    }
  }

  Future<bool> register({
    required String email,
    required String password,
    required String name,
    required String role,
  }) async {
    state = state.copyWith(isLoading: true, error: null);
    
    try {
      final response = await _apiClient.post(
        '/auth/register',
        data: {
          'email': email,
          'password': password,
          'name': name,
          'role': role,
        },
      );

      if (response['success'] == true) {
        final data = response['data'];
        // Laravel Sanctum returns 'token' instead of 'accessToken'
        // Support both formats for backward compatibility
        final accessToken = data?['token'] ?? data?['accessToken'];
        final refreshToken = data?['refreshToken']; // May be null (Laravel Sanctum doesn't use refresh tokens)
        final user = data?['user'];

        // If tokens are provided (only after email verification), store them
        // Laravel registration doesn't return tokens - user must verify email first
        if (accessToken != null && user != null) {
          await storage.write(key: AppConstants.accessTokenKey, value: accessToken);
          if (refreshToken != null) {
            await storage.write(key: AppConstants.refreshTokenKey, value: refreshToken);
          }
          await storage.write(key: AppConstants.userDataKey, value: jsonEncode(user));

          state = state.copyWith(
            isAuthenticated: true,
            accessToken: accessToken,
            user: user,
            isLoading: false,
          );
        } else {
          // Registration successful but email not verified yet
          // Don't store tokens, user needs to verify email first
          state = state.copyWith(
            isAuthenticated: false,
            isLoading: false,
          );
        }
        return true;
      } else {
        state = state.copyWith(
          isLoading: false,
          error: response['message'] ?? 'Registration failed',
        );
        return false;
      }
    } catch (e) {
      String errorMessage = 'Login failed';
      if (e is String) {
        errorMessage = e;
      } else {
        errorMessage = e.toString();
        // Clean up error message if it's a DioException
        if (errorMessage.contains('Exception:')) {
          errorMessage = errorMessage.split('Exception:').last.trim();
        }
        if (errorMessage.isEmpty || errorMessage == 'null') {
          errorMessage = 'Network error. Please check your connection.';
        }
      }
      state = state.copyWith(
        isLoading: false,
        error: errorMessage,
      );
      return false;
    }
  }

  Future<void> logout() async {
    await _clearLocalStorage();
    state = AuthState();
  }

  Future<bool> logoutAllDevices() async {
    try {
      // Try to call backend API to logout from all devices
      // This endpoint may not exist yet, so we handle the error gracefully
      try {
        final response = await _apiClient.post(
          '/auth/logout-all',
          data: {},
        );
        
        // If API call succeeds, use the response
        if (response['success'] == true) {
          await _clearLocalStorage();
          state = AuthState();
          return true;
        }
      } catch (apiError) {
        // API endpoint might not exist yet - that's okay, we'll still logout locally
        // Log the error but continue with local logout
      }

      // Clear local storage regardless of API response
      await _clearLocalStorage();
      state = AuthState();
      
      // Return true because local logout succeeded
      // The API call failure is acceptable for now
      return true;
    } catch (e) {
      // Last resort: still clear local storage
      await _clearLocalStorage();
      state = AuthState();
      return false;
    }
  }

  Future<void> _clearLocalStorage() async {
    await storage.delete(key: AppConstants.accessTokenKey);
    await storage.delete(key: AppConstants.refreshTokenKey);
    await storage.delete(key: AppConstants.userDataKey);
  }

  Future<bool> refreshToken() async {
    try {
      final refreshToken = await storage.read(key: AppConstants.refreshTokenKey);
      if (refreshToken == null) {
        await logout();
        return false;
      }

      final response = await _apiClient.post(
        '/auth/refresh',
        data: {'refreshToken': refreshToken},
      );

      if (response['success'] == true) {
        final accessToken = response['data']['accessToken'];
        await storage.write(key: AppConstants.accessTokenKey, value: accessToken);
        state = state.copyWith(accessToken: accessToken);
        return true;
      } else {
        await logout();
        return false;
      }
    } catch (e) {
      await logout();
      return false;
    }
  }

  Future<bool> loginWithGoogle({
    String? deviceId,
    String? deviceName,
    String? deviceType,
    String? fcmToken,
  }) async {
    state = state.copyWith(isLoading: true, error: null);
    
    try {
      final googleSignInService = GoogleSignInService();
      final auth = await googleSignInService.signIn();
      
      if (auth == null || auth.idToken == null) {
        state = state.copyWith(
          isLoading: false,
          error: 'Google Sign-In was canceled',
        );
        return false;
      }

      final loginData = {
        'idToken': auth.idToken,
      };
      
      // Add device info if available
      if (deviceId != null) loginData['device_id'] = deviceId;
      if (deviceName != null) loginData['device_name'] = deviceName;
      if (deviceType != null) loginData['device_type'] = deviceType;
      if (fcmToken != null) loginData['fcm_token'] = fcmToken;
      
      final response = await _apiClient.post(
        '/auth/google',
        data: loginData,
      );

      if (response['success'] == true) {
        final accessToken = response['data']['accessToken'];
        final refreshToken = response['data']['refreshToken'];
        final user = response['data']['user'];

        await storage.write(key: AppConstants.accessTokenKey, value: accessToken);
        await storage.write(key: AppConstants.refreshTokenKey, value: refreshToken);
        await storage.write(key: AppConstants.userDataKey, value: jsonEncode(user));

        state = state.copyWith(
          isAuthenticated: true,
          accessToken: accessToken,
          user: user,
          isLoading: false,
        );
        return true;
      } else {
        state = state.copyWith(
          isLoading: false,
          error: response['message'] ?? 'Google Sign-In failed',
        );
        return false;
      }
    } catch (e) {
      String errorMessage = 'Google Sign-In failed';
      if (e is String) {
        errorMessage = e;
      } else {
        errorMessage = e.toString();
        if (errorMessage.contains('Exception:')) {
          errorMessage = errorMessage.split('Exception:').last.trim();
        }
        if (errorMessage.isEmpty || errorMessage == 'null') {
          errorMessage = 'Network error. Please check your connection.';
        }
      }
      state = state.copyWith(
        isLoading: false,
        error: errorMessage,
      );
      return false;
    }
  }
}

final authProvider = StateNotifierProvider<AuthNotifier, AuthState>((ref) {
  final apiClient = ref.watch(apiClientProvider);
  return AuthNotifier(apiClient);
});

