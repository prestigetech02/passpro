import '../network/api_client.dart';

class CommunityService {
  final ApiClient _apiClient = ApiClient();

  /// Join an event community
  Future<Map<String, dynamic>> joinCommunity(String eventId) async {
    try {
      final response = await _apiClient.post('/communities/event/$eventId/join');
      return response['data'] as Map<String, dynamic>;
    } catch (e) {
      throw Exception('Failed to join community: $e');
    }
  }

  /// Check if user is a member of the event community
  Future<Map<String, dynamic>> checkMembership(String eventId) async {
    try {
      final response = await _apiClient.get('/communities/event/$eventId/membership');
      return response['data'] as Map<String, dynamic>;
    } catch (e) {
      // If API call fails, return default values
      return {
        'isMember': false,
        'memberCount': 0,
        'hasTicket': false,
      };
    }
  }

  /// Get member count for an event community (public, no auth required)
  Future<int> getMemberCount(String eventId) async {
    try {
      final response = await _apiClient.get('/communities/event/$eventId/member-count');
      return (response['data'] as Map<String, dynamic>)['memberCount'] as int? ?? 0;
    } catch (e) {
      return 0;
    }
  }

  /// Leave an event community
  Future<Map<String, dynamic>> leaveCommunity(String eventId) async {
    try {
      final response = await _apiClient.delete('/communities/event/$eventId/leave');
      return response['data'] as Map<String, dynamic>;
    } catch (e) {
      throw Exception('Failed to leave community: $e');
    }
  }

  /// Get user's communities (events they have tickets for)
  Future<List<Map<String, dynamic>>> getMyCommunities() async {
    try {
      final response = await _apiClient.get('/communities/my-communities');
      final data = response['data'] as List<dynamic>;
      return data.map((item) => item as Map<String, dynamic>).toList();
    } catch (e) {
      throw Exception('Failed to get my communities: $e');
    }
  }

  /// Get chat room members with their locations
  Future<Map<String, dynamic>> getChatRoomMembers(String chatRoomId) async {
    try {
      final response = await _apiClient.get('/communities/chat-room/$chatRoomId/members');
      return response['data'] as Map<String, dynamic>;
    } catch (e) {
      throw Exception('Failed to get chat room members: $e');
    }
  }
}

