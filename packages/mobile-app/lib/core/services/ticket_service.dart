import '../network/api_client.dart';

class TicketService {
  final ApiClient _apiClient = ApiClient();

  /// Get tickets for an event
  Future<List<Map<String, dynamic>>> getEventTickets(String eventId) async {
    try {
      print('🎫 Fetching tickets for event: $eventId');
      final response = await _apiClient.get('/tickets/event/$eventId');
      final data = response['data'] as List<dynamic>;
      final tickets = data.map((item) => item as Map<String, dynamic>).toList();
      print('✅ Fetched ${tickets.length} tickets for event $eventId');
      if (tickets.isEmpty) {
        print('⚠️ No tickets found for event $eventId');
      } else {
        tickets.forEach((ticket) {
          print('  - Ticket: ${ticket['type_name']}, Price: ${ticket['price']}, Sale Start: ${ticket['sale_start_date']}, Sale End: ${ticket['sale_end_date']}');
        });
      }
      return tickets;
    } catch (e) {
      print('❌ Error fetching tickets for event $eventId: $e');
      throw Exception('Failed to get event tickets: $e');
    }
  }

  /// Get ticket by ID
  Future<Map<String, dynamic>> getTicket(String ticketId) async {
    try {
      final response = await _apiClient.get('/tickets/$ticketId');
      return response['data'] as Map<String, dynamic>;
    } catch (e) {
      throw Exception('Failed to get ticket: $e');
    }
  }

  /// Create a new ticket
  Future<Map<String, dynamic>> createTicket({
    required String eventId,
    required String typeName,
    required double price,
    int? quantity,
    required bool isGroupTicket,
    int? groupSize,
    String? description,
    required DateTime saleStartDate,
    required DateTime saleEndDate,
  }) async {
    try {
      final response = await _apiClient.post('/tickets', data: {
        'event_id': eventId,
        'type_name': typeName,
        'price': price,
        'quantity': quantity,
        'is_group_ticket': isGroupTicket,
        'group_size': groupSize,
        'description': description,
        'sale_start_date': saleStartDate.toIso8601String(),
        'sale_end_date': saleEndDate.toIso8601String(),
      });
      return response['data'] as Map<String, dynamic>;
    } catch (e) {
      throw Exception('Failed to create ticket: $e');
    }
  }
}

