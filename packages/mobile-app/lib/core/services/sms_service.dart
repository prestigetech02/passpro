import '../network/api_client.dart';

class SmsService {
  final ApiClient _apiClient = ApiClient();

  /// Validate phone number
  Future<Map<String, dynamic>> validatePhone(String phoneNumber) async {
    try {
      final response = await _apiClient.post(
        '/sms/validate-phone',
        data: {'phoneNumber': phoneNumber},
      );
      return response['data'] as Map<String, dynamic>;
    } catch (e) {
      throw Exception('Failed to validate phone: $e');
    }
  }

  /// Send single SMS
  Future<Map<String, dynamic>> sendSMS({
    required String phoneNumber,
    required String message,
    String? senderId,
  }) async {
    try {
      final response = await _apiClient.post(
        '/sms/send',
        data: {
          'phoneNumber': phoneNumber,
          'message': message,
          if (senderId != null) 'senderId': senderId,
        },
      );
      return response['data'] as Map<String, dynamic>;
    } catch (e) {
      throw Exception('Failed to send SMS: $e');
    }
  }

  /// Get delivery status
  Future<Map<String, dynamic>> getDeliveryStatus(String messageId) async {
    try {
      final response = await _apiClient.get('/sms/delivery-status/$messageId');
      return response['data'] as Map<String, dynamic>;
    } catch (e) {
      throw Exception('Failed to get delivery status: $e');
    }
  }

  /// Create SMS campaign
  Future<Map<String, dynamic>> createCampaign({
    required String eventId,
    required String name,
    required String message,
    String? templateId,
    required String recipientType, // 'all', 'purchased', 'bookmarked', 'custom'
    Map<String, dynamic>? recipientFilters,
    DateTime? scheduledAt,
  }) async {
    try {
      final response = await _apiClient.post(
        '/sms/campaigns',
        data: {
          'eventId': eventId,
          'name': name,
          'message': message,
          if (templateId != null) 'templateId': templateId,
          'recipientType': recipientType,
          if (recipientFilters != null) 'recipientFilters': recipientFilters,
          if (scheduledAt != null) 'scheduledAt': scheduledAt.toIso8601String(),
        },
      );
      return response['data'] as Map<String, dynamic>;
    } catch (e) {
      throw Exception('Failed to create campaign: $e');
    }
  }

  /// Get all campaigns
  Future<List<Map<String, dynamic>>> getCampaigns({
    String? eventId,
    String? status,
    int limit = 50,
    int offset = 0,
  }) async {
    try {
      final queryParams = <String, dynamic>{
        'limit': limit,
        'offset': offset,
      };
      if (eventId != null) queryParams['eventId'] = eventId;
      if (status != null) queryParams['status'] = status;

      final response = await _apiClient.get(
        '/sms/campaigns',
        queryParameters: queryParams,
      );
      final data = response['data'] as Map<String, dynamic>;
      final campaigns = data['campaigns'] as List<dynamic>;
      return campaigns.map((item) => item as Map<String, dynamic>).toList();
    } catch (e) {
      throw Exception('Failed to get campaigns: $e');
    }
  }

  /// Get campaign details
  Future<Map<String, dynamic>> getCampaignDetails(String campaignId) async {
    try {
      final response = await _apiClient.get('/sms/campaigns/$campaignId');
      return response['data'] as Map<String, dynamic>;
    } catch (e) {
      throw Exception('Failed to get campaign details: $e');
    }
  }

  /// Send campaign
  Future<Map<String, dynamic>> sendCampaign(
    String campaignId, {
    String paymentMethod = 'gateway', // 'wallet' or 'gateway'
  }) async {
    try {
      final response = await _apiClient.post(
        '/sms/campaigns/$campaignId/send',
        data: {
          'paymentMethod': paymentMethod,
        },
      );
      return response['data'] as Map<String, dynamic>? ?? {};
    } catch (e) {
      throw Exception('Failed to send campaign: $e');
    }
  }

  /// Cancel campaign
  Future<void> cancelCampaign(String campaignId) async {
    try {
      await _apiClient.delete('/sms/campaigns/$campaignId');
    } catch (e) {
      throw Exception('Failed to cancel campaign: $e');
    }
  }

  /// Opt out of SMS
  Future<void> optOut({
    required String phoneNumber,
    String? reason,
  }) async {
    try {
      await _apiClient.post(
        '/sms/opt-out',
        data: {
          'phoneNumber': phoneNumber,
          if (reason != null) 'reason': reason,
        },
      );
    } catch (e) {
      throw Exception('Failed to opt out: $e');
    }
  }
}



