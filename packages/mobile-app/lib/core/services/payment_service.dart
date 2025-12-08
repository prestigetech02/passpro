import '../network/api_client.dart';

enum PaymentProvider {
  flutterwave,
  paystack,
}

class PaymentService {
  final ApiClient _apiClient = ApiClient();

  /// Initialize payment with selected provider
  Future<Map<String, dynamic>> initializePayment({
    required PaymentProvider provider,
    required double amount,
    required String email,
    String? currency,
    String? reference,
    Map<String, dynamic>? metadata,
    String? callbackUrl,
  }) async {
    try {
      final response = await _apiClient.dio.post(
        '/api/v1/payments/initialize',
        data: {
          'provider': provider == PaymentProvider.flutterwave ? 'flutterwave' : 'paystack',
          'amount': amount,
          'email': email,
          'currency': currency ?? 'NGN',
          'reference': reference,
          'metadata': metadata,
          'callbackUrl': callbackUrl,
        },
      );

      return response.data;
    } catch (e) {
      throw Exception('Failed to initialize payment: $e');
    }
  }

  /// Verify payment
  Future<Map<String, dynamic>> verifyPayment({
    required PaymentProvider provider,
    required String transactionIdOrReference,
  }) async {
    try {
      final response = await _apiClient.dio.post(
        '/api/v1/payments/verify',
        data: {
          'provider': provider == PaymentProvider.flutterwave ? 'flutterwave' : 'paystack',
          'transactionIdOrReference': transactionIdOrReference,
        },
      );

      return response.data;
    } catch (e) {
      throw Exception('Failed to verify payment: $e');
    }
  }

  /// Get available payment providers
  Future<List<String>> getAvailableProviders() async {
    try {
      final response = await _apiClient.dio.get('/api/v1/payments/providers');
      return List<String>.from(response.data['providers'] ?? []);
    } catch (e) {
      // Return default providers if API fails
      return ['flutterwave', 'paystack'];
    }
  }
}

