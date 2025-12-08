import 'dart:io';
import 'package:dio/dio.dart';
import '../network/api_client.dart';

class ProfileService {
  final ApiClient _apiClient = ApiClient();

  /// Get current user profile
  Future<Map<String, dynamic>> getProfile() async {
    try {
      final response = await _apiClient.get('/profile');
      return response['data'] as Map<String, dynamic>;
    } catch (e) {
      throw Exception('Failed to get profile: $e');
    }
  }

  /// Update user profile
  Future<Map<String, dynamic>> updateProfile({
    String? name,
    String? fcmToken,
    String? phone,
    String? street,
    String? town,
    String? country,
    String? state,
    List<String>? interests,
    bool? loginAlertsEnabled,
  }) async {
    try {
      final data = <String, dynamic>{};
      if (name != null) data['name'] = name;
      if (fcmToken != null) data['fcm_token'] = fcmToken;
      if (phone != null) data['phone'] = phone;
      if (street != null) data['street'] = street;
      if (town != null) data['town'] = town;
      if (country != null) data['country'] = country;
      if (state != null) data['state'] = state;
      if (interests != null) data['interests'] = interests;
      if (loginAlertsEnabled != null) data['login_alerts_enabled'] = loginAlertsEnabled;

      final response = await _apiClient.put('/profile', data: data);
      return response['data'] as Map<String, dynamic>;
    } catch (e) {
      throw Exception('Failed to update profile: $e');
    }
  }

  /// Update user avatar
  Future<Map<String, dynamic>> updateAvatar(File imageFile) async {
    try {
      final formData = FormData.fromMap({
        'avatar': await MultipartFile.fromFile(
          imageFile.path,
          filename: imageFile.path.split('/').last,
        ),
      });

      final response = await _apiClient.dio.put(
        '/profile/avatar',
        data: formData,
        options: Options(
          sendTimeout: const Duration(seconds: 60), // 60 seconds for upload
          receiveTimeout: const Duration(seconds: 60),
        ),
      );

      return response.data['data'] as Map<String, dynamic>;
    } catch (e) {
      throw Exception('Failed to update avatar: $e');
    }
  }

  /// Change password
  Future<void> changePassword({
    required String currentPassword,
    required String newPassword,
  }) async {
    try {
      await _apiClient.put('/profile/change-password', data: {
        'currentPassword': currentPassword,
        'newPassword': newPassword,
      });
    } catch (e) {
      throw Exception('Failed to change password: $e');
    }
  }

  /// Get user's transaction history
  Future<Map<String, dynamic>> getTransactions({
    String? status,
    int? limit,
    int? offset,
  }) async {
    try {
      final queryParams = <String, dynamic>{};
      if (status != null) queryParams['status'] = status;
      if (limit != null) queryParams['limit'] = limit;
      if (offset != null) queryParams['offset'] = offset;

      final response = await _apiClient.get(
        '/profile/transactions',
        queryParameters: queryParams,
      );
      return response;
    } catch (e) {
      throw Exception('Failed to get transactions: $e');
    }
  }

  /// Get user's purchased tickets
  Future<Map<String, dynamic>> getTickets({
    String? status,
    int? limit,
    int? offset,
  }) async {
    try {
      final queryParams = <String, dynamic>{};
      if (status != null) queryParams['status'] = status;
      if (limit != null) queryParams['limit'] = limit;
      if (offset != null) queryParams['offset'] = offset;

      final response = await _apiClient.get(
        '/profile/tickets',
        queryParameters: queryParams,
      );
      return response;
    } catch (e) {
      throw Exception('Failed to get tickets: $e');
    }
  }

  /// Get user's event history
  Future<Map<String, dynamic>> getEventHistory({
    int? limit,
    int? offset,
  }) async {
    try {
      final queryParams = <String, dynamic>{};
      if (limit != null) queryParams['limit'] = limit;
      if (offset != null) queryParams['offset'] = offset;

      final response = await _apiClient.get(
        '/profile/events',
        queryParameters: queryParams,
      );
      return response;
    } catch (e) {
      throw Exception('Failed to get event history: $e');
    }
  }

  /// Update user location
  Future<Map<String, dynamic>> updateLocation({
    required double latitude,
    required double longitude,
    bool? locationSharingEnabled,
  }) async {
    try {
      final data = <String, dynamic>{
        'latitude': latitude,
        'longitude': longitude,
      };
      if (locationSharingEnabled != null) {
        data['locationSharingEnabled'] = locationSharingEnabled;
      }

      final response = await _apiClient.post('/profile/location', data: data);
      return response['data'] as Map<String, dynamic>;
    } catch (e) {
      throw Exception('Failed to update location: $e');
    }
  }

  /// Get user location
  Future<Map<String, dynamic>> getLocation() async {
    try {
      final response = await _apiClient.get('/profile/location');
      return response['data'] as Map<String, dynamic>;
    } catch (e) {
      throw Exception('Failed to get location: $e');
    }
  }

  /// Toggle location sharing
  Future<Map<String, dynamic>> toggleLocationSharing(bool enabled) async {
    try {
      final response = await _apiClient.put('/profile/location/sharing', data: {
        'enabled': enabled,
      });
      return response['data'] as Map<String, dynamic>;
    } catch (e) {
      throw Exception('Failed to toggle location sharing: $e');
    }
  }
}

