import '../network/api_client.dart';

class CategoryService {
  final ApiClient _apiClient = ApiClient();

  /// Get all categories
  Future<List<Map<String, dynamic>>> getCategories() async {
    try {
      final response = await _apiClient.get('/categories');
      
      if (response['data'] == null) {
        return [];
      }
      
      final data = response['data'] as List<dynamic>;
      final categories = data.map((item) => item as Map<String, dynamic>).toList();
      
      return categories;
    } catch (e) {
      throw Exception('Failed to get categories: $e');
    }
  }
}

