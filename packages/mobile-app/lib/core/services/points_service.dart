import '../network/api_client.dart';

class PointsService {
  final ApiClient _apiClient = ApiClient();

  /// Get user points balance
  Future<Map<String, dynamic>> getPointsBalance() async {
    try {
      final response = await _apiClient.get('/points');
      return response['data'] as Map<String, dynamic>;
    } catch (e) {
      throw Exception('Failed to get points balance: $e');
    }
  }

  /// Get points transaction history
  Future<Map<String, dynamic>> getPointsHistory({
    int? limit,
    int? offset,
    String? type,
  }) async {
    try {
      final queryParams = <String, dynamic>{};
      if (limit != null) queryParams['limit'] = limit;
      if (offset != null) queryParams['offset'] = offset;
      if (type != null) queryParams['type'] = type;

      final response = await _apiClient.get(
        '/points/history',
        queryParameters: queryParams,
      );
      return response['data'] as Map<String, dynamic>;
    } catch (e) {
      throw Exception('Failed to get points history: $e');
    }
  }

  /// Get expiring points
  Future<Map<String, dynamic>> getExpiringPoints({int? days}) async {
    try {
      final queryParams = <String, dynamic>{};
      if (days != null) queryParams['days'] = days;

      final response = await _apiClient.get(
        '/points/expiring',
        queryParameters: queryParams,
      );
      return response['data'] as Map<String, dynamic>;
    } catch (e) {
      throw Exception('Failed to get expiring points: $e');
    }
  }

  /// Spend points
  Future<Map<String, dynamic>> spendPoints({
    required int points,
    required String description,
  }) async {
    try {
      final response = await _apiClient.post('/points/spend', data: {
        'points': points,
        'description': description,
      });
      return response['data'] as Map<String, dynamic>;
    } catch (e) {
      throw Exception('Failed to spend points: $e');
    }
  }

  /// Calculate discount for points
  Future<Map<String, dynamic>> calculateDiscount({
    required double totalAmount,
    required int pointsToUse,
  }) async {
    try {
      final response = await _apiClient.post('/points/calculate-discount', data: {
        'totalAmount': totalAmount,
        'pointsToUse': pointsToUse,
      });
      return response['data'] as Map<String, dynamic>;
    } catch (e) {
      throw Exception('Failed to calculate discount: $e');
    }
  }

  /// Get available discount options
  Future<List<Map<String, dynamic>>> getAvailableDiscounts({
    required double totalAmount,
  }) async {
    try {
      final response = await _apiClient.get(
        '/points/discounts',
        queryParameters: {'totalAmount': totalAmount},
      );
      final data = response['data'] as List<dynamic>;
      return data.map((item) => item as Map<String, dynamic>).toList();
    } catch (e) {
      throw Exception('Failed to get available discounts: $e');
    }
  }

  /// Check exclusive event access
  Future<Map<String, dynamic>> checkExclusiveAccess({
    required String eventId,
    required int requiredPoints,
  }) async {
    try {
      final response = await _apiClient.get(
        '/points/exclusive-access/$eventId',
        queryParameters: {'requiredPoints': requiredPoints},
      );
      return response['data'] as Map<String, dynamic>;
    } catch (e) {
      throw Exception('Failed to check exclusive access: $e');
    }
  }

  /// Award points for booking success (viewing success screen)
  Future<Map<String, dynamic>> awardBookingSuccessPoints({
    required String transactionReference,
  }) async {
    try {
      final response = await _apiClient.post(
        '/points/award-booking-success',
        data: {
          'transaction_reference': transactionReference,
        },
      );
      return response['data'] as Map<String, dynamic>;
    } catch (e) {
      throw Exception('Failed to award booking success points: $e');
    }
  }
}

