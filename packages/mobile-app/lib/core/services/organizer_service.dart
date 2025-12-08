import '../network/api_client.dart';

class OrganizerService {
  final ApiClient _apiClient = ApiClient();

  /// Get top organizers
  Future<List<Map<String, dynamic>>> getTopOrganizers({int limit = 10}) async {
    try {
      final response = await _apiClient.get('/organizers/top', queryParameters: {'limit': limit});
      final data = response['data'] as List<dynamic>;
      return data.map((item) => item as Map<String, dynamic>).toList();
    } catch (e) {
      throw Exception('Failed to get top organizers: $e');
    }
  }

  /// Get organizer by ID with details and events
  Future<Map<String, dynamic>> getOrganizerById(String organizerId) async {
    try {
      final response = await _apiClient.get('/organizers/$organizerId');
      return response['data'] as Map<String, dynamic>;
    } catch (e) {
      throw Exception('Failed to get organizer details: $e');
    }
  }

  /// Get my events (for logged-in organizer)
  Future<List<Map<String, dynamic>>> getMyEvents() async {
    try {
      final response = await _apiClient.get('/events/my-events');
      final data = response['data'] as List<dynamic>;
      return data.map((item) => item as Map<String, dynamic>).toList();
    } catch (e) {
      throw Exception('Failed to get my events: $e');
    }
  }
}

