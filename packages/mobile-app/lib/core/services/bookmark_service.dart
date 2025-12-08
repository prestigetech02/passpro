import '../network/api_client.dart';

class BookmarkService {
  final ApiClient _apiClient = ApiClient();

  /// Toggle bookmark (add if not bookmarked, remove if bookmarked)
  Future<Map<String, dynamic>> toggleBookmark(String eventId) async {
    try {
      final response = await _apiClient.put('/bookmarks/$eventId/toggle');
      return response['data'] as Map<String, dynamic>;
    } catch (e) {
      throw Exception('Failed to toggle bookmark: $e');
    }
  }

  /// Add event to bookmarks
  Future<Map<String, dynamic>> addBookmark(String eventId) async {
    try {
      final response = await _apiClient.post('/bookmarks/$eventId');
      return response['data'] as Map<String, dynamic>;
    } catch (e) {
      throw Exception('Failed to add bookmark: $e');
    }
  }

  /// Remove event from bookmarks
  Future<void> removeBookmark(String eventId) async {
    try {
      await _apiClient.delete('/bookmarks/$eventId');
    } catch (e) {
      throw Exception('Failed to remove bookmark: $e');
    }
  }

  /// Get all bookmarked events for the current user
  Future<List<Map<String, dynamic>>> getBookmarkedEvents() async {
    try {
      final response = await _apiClient.get('/bookmarks');
      final data = response['data'] as List<dynamic>;
      return data.map((item) => item as Map<String, dynamic>).toList();
    } catch (e) {
      throw Exception('Failed to get bookmarked events: $e');
    }
  }

  /// Check if an event is bookmarked
  Future<bool> isBookmarked(String eventId) async {
    try {
      final response = await _apiClient.get('/bookmarks/$eventId/status');
      final data = response['data'] as Map<String, dynamic>;
      return data['isBookmarked'] as bool? ?? false;
    } catch (e) {
      throw Exception('Failed to check bookmark status: $e');
    }
  }
}

