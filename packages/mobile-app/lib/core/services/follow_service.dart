import '../network/api_client.dart';

class FollowService {
  final ApiClient _apiClient = ApiClient();

  /// Toggle follow status for an organizer
  Future<Map<String, dynamic>> toggleFollow(String organizerId) async {
    try {
      final response = await _apiClient.put('/follows/$organizerId/toggle');
      return response['data'] as Map<String, dynamic>;
    } catch (e) {
      throw Exception('Failed to toggle follow: $e');
    }
  }

  /// Follow an organizer
  Future<Map<String, dynamic>> followOrganizer(String organizerId) async {
    try {
      final response = await _apiClient.post('/follows/$organizerId');
      return response['data'] as Map<String, dynamic>;
    } catch (e) {
      throw Exception('Failed to follow organizer: $e');
    }
  }

  /// Unfollow an organizer
  Future<Map<String, dynamic>> unfollowOrganizer(String organizerId) async {
    try {
      final response = await _apiClient.delete('/follows/$organizerId');
      return response['data'] as Map<String, dynamic>;
    } catch (e) {
      throw Exception('Failed to unfollow organizer: $e');
    }
  }

  /// Check if user is following an organizer
  Future<bool> isFollowing(String organizerId) async {
    try {
      final response = await _apiClient.get('/follows/$organizerId/status');
      return response['data']['isFollowing'] as bool? ?? false;
    } catch (e) {
      return false;
    }
  }
}

