import '../network/api_client.dart';

class PromotionPlanService {
  final ApiClient _apiClient = ApiClient();

  /// Get all promotion plans
  Future<List<Map<String, dynamic>>> getPromotionPlans({bool activeOnly = true}) async {
    try {
      final response = await _apiClient.get(
        '/promotion-plans',
        queryParameters: {'active_only': activeOnly.toString()},
      );
      final data = response['data'] as List<dynamic>;
      return data.map((item) => item as Map<String, dynamic>).toList();
    } catch (e) {
      throw Exception('Failed to get promotion plans: $e');
    }
  }

  /// Get promotion plan by ID
  Future<Map<String, dynamic>> getPromotionPlanById(String id) async {
    try {
      final response = await _apiClient.get('/promotion-plans/$id');
      return response['data'] as Map<String, dynamic>;
    } catch (e) {
      throw Exception('Failed to get promotion plan: $e');
    }
  }

  /// Activate promotion plan for an event
  Future<Map<String, dynamic>> activatePromotionPlan({
    required String eventId,
    required String promotionPlanId,
    String paymentMethod = 'gateway', // 'wallet' or 'gateway'
  }) async {
    try {
      final response = await _apiClient.post(
        '/promotion-plans/activate',
        data: {
          'eventId': eventId,
          'promotionPlanId': promotionPlanId,
          'paymentMethod': paymentMethod,
        },
      );
      return response['data'] as Map<String, dynamic>;
    } catch (e) {
      throw Exception('Failed to activate promotion plan: $e');
    }
  }
}

