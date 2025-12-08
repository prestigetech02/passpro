import '../network/api_client.dart';

class MessageService {
  final ApiClient _apiClient = ApiClient();

  /// Get chat room ID for an event
  Future<String> getChatRoomId(String eventId) async {
    try {
      final response = await _apiClient.get('/messages/event/$eventId/chat-room');
      return response['data']['chatRoomId'] as String;
    } catch (e) {
      throw Exception('Failed to get chat room: $e');
    }
  }

  /// Get messages for a chat room
  Future<List<Map<String, dynamic>>> getMessages(String chatRoomId, {int limit = 50, int offset = 0}) async {
    try {
      final response = await _apiClient.get('/messages/$chatRoomId?limit=$limit&offset=$offset');
      final data = response['data'] as List<dynamic>;
      return data.map((item) => item as Map<String, dynamic>).toList();
    } catch (e) {
      throw Exception('Failed to get messages: $e');
    }
  }

  /// Send a message (REST API fallback, but Socket.io is preferred)
  Future<Map<String, dynamic>> sendMessage(String chatRoomId, String content, {String? type}) async {
    try {
      final response = await _apiClient.post('/messages/$chatRoomId', data: {
        'content': content,
        'type': type ?? 'text',
      });
      return response['data'] as Map<String, dynamic>;
    } catch (e) {
      throw Exception('Failed to send message: $e');
    }
  }
}

