import '../network/api_client.dart';

class ContactApiService {
  final ApiClient _apiClient = ApiClient();

  /// Sync contacts with backend
  Future<Map<String, dynamic>> syncContacts(
    List<Map<String, dynamic>> contacts,
  ) async {
    try {
      final response = await _apiClient.post('/contacts/sync', data: {
        'contacts': contacts,
      });
      return response['data'] as Map<String, dynamic>;
    } catch (e) {
      throw Exception('Failed to sync contacts: $e');
    }
  }

  /// Get matched contacts (contacts that are registered users)
  Future<List<Map<String, dynamic>>> getMatchedContacts() async {
    try {
      final response = await _apiClient.get('/contacts/matches');
      final data = response['data'] as List<dynamic>;
      return data.map((item) => item as Map<String, dynamic>).toList();
    } catch (e) {
      throw Exception('Failed to get matched contacts: $e');
    }
  }

  /// Get all synced contacts
  Future<Map<String, dynamic>> getContacts() async {
    try {
      final response = await _apiClient.get('/contacts');
      return response;
    } catch (e) {
      throw Exception('Failed to get contacts: $e');
    }
  }

  /// Delete all contacts
  Future<void> deleteContacts() async {
    try {
      await _apiClient.delete('/contacts');
    } catch (e) {
      throw Exception('Failed to delete contacts: $e');
    }
  }

  /// Toggle contacts sync
  Future<Map<String, dynamic>> toggleContactsSync(bool enabled) async {
    try {
      final response = await _apiClient.put('/contacts/sync/toggle', data: {
        'enabled': enabled,
      });
      return response['data'] as Map<String, dynamic>;
    } catch (e) {
      throw Exception('Failed to toggle contacts sync: $e');
    }
  }
}

