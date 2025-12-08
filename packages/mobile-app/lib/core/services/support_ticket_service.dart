import '../network/api_client.dart';

class SupportTicketService {
  final ApiClient _apiClient = ApiClient();

  /// Create a new support ticket
  Future<Map<String, dynamic>> createTicket({
    required String subject,
    required String message,
    String priority = 'medium',
  }) async {
    final response = await _apiClient.post('/support-tickets', data: {
      'subject': subject,
      'message': message,
      'priority': priority,
    });
    return response['data'] as Map<String, dynamic>;
  }

  /// Get all tickets for the current user
  Future<List<Map<String, dynamic>>> getMyTickets() async {
    final response = await _apiClient.get('/support-tickets/my');
    return (response['data'] as List).map((e) => e as Map<String, dynamic>).toList();
  }

  /// Get ticket details by ID
  Future<Map<String, dynamic>> getTicketById(String ticketId) async {
    final response = await _apiClient.get('/support-tickets/$ticketId');
    return response['data'] as Map<String, dynamic>;
  }

  /// Add a reply to a ticket
  Future<Map<String, dynamic>> addReply({
    required String ticketId,
    required String message,
  }) async {
    final response = await _apiClient.post(
      '/support-tickets/$ticketId/replies',
      data: {'message': message},
    );
    return response['data'] as Map<String, dynamic>;
  }
}

