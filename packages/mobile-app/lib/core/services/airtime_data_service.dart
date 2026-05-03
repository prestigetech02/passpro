import '../network/api_client.dart';

class AirtimeDataService {
  final ApiClient _apiClient = ApiClient();

  /// Get network providers
  Future<List<Map<String, dynamic>>> getNetworks() async {
    try {
      final response = await _apiClient.get('/airtime-data/networks');
      final data = response['data'] as Map<String, dynamic>;
      final networks = data['networks'] as List<dynamic>;
      return networks.map((item) => item as Map<String, dynamic>).toList();
    } catch (e) {
      throw Exception('Failed to get networks: $e');
    }
  }

  /// Purchase airtime (recharge)
  Future<Map<String, dynamic>> purchaseAirtime({
    required String phoneNumber,
    required double amount,
    required String network,
    String paymentMethod = 'gateway', // 'wallet' or 'gateway'
  }) async {
    try {
      final response = await _apiClient.post(
        '/airtime-data/airtime',
        data: {
          'phoneNumber': phoneNumber,
          'amount': amount,
          'network': network,
          'paymentMethod': paymentMethod,
        },
      );
      return response['data'] as Map<String, dynamic>;
    } catch (e) {
      throw Exception('Failed to purchase airtime: $e');
    }
  }

  /// Purchase internet data
  Future<Map<String, dynamic>> purchaseData({
    required String phoneNumber,
    required String dataPlan,
    required String network,
    required double amount, // Amount from the selected plan
    String paymentMethod = 'gateway', // 'wallet' or 'gateway'
  }) async {
    try {
      final response = await _apiClient.post(
        '/airtime-data/data',
        data: {
          'phoneNumber': phoneNumber,
          'dataPlan': dataPlan,
          'network': network,
          'amount': amount,
          'paymentMethod': paymentMethod,
        },
      );
      return response['data'] as Map<String, dynamic>;
    } catch (e) {
      throw Exception('Failed to purchase data: $e');
    }
  }

  /// Get available data plans for a network
  /// Note: Phone number is optional (Payscribe doesn't require it)
  Future<List<Map<String, dynamic>>> getDataPlans(String network, {String? phoneNumber}) async {
    try {
      // Build query parameters
      final queryParams = <String, dynamic>{};
      if (phoneNumber != null && phoneNumber.isNotEmpty) {
        queryParams['phone'] = phoneNumber;
      }

      final response = await _apiClient.get(
        '/airtime-data/data-plans/$network',
        queryParameters: queryParams.isNotEmpty ? queryParams : null,
      );
      
      // Check if response has data
      if (response['data'] == null) {
        throw Exception('Invalid response format: data field is missing');
      }
      
      final data = response['data'] as Map<String, dynamic>;
      
      // Check if plans exist in data
      if (data['plans'] == null) {
        throw Exception('Invalid response format: plans field is missing');
      }
      
      final plans = data['plans'] as List<dynamic>;
      final mappedPlans = plans.map((item) => item as Map<String, dynamic>).toList();
      
      return mappedPlans;
    } catch (e) {
      throw Exception('Failed to get data plans: $e');
    }
  }

  /// Get transaction status
  Future<Map<String, dynamic>> getTransactionStatus(String transactionId) async {
    try {
      final response = await _apiClient.get('/airtime-data/transaction/$transactionId');
      return response['data'] as Map<String, dynamic>;
    } catch (e) {
      throw Exception('Failed to get transaction status: $e');
    }
  }

  /// Get user's transaction history
  Future<List<Map<String, dynamic>>> getTransactions({
    String? type, // 'airtime' or 'data'
    int limit = 50,
    int offset = 0,
  }) async {
    try {
      final queryParams = <String, dynamic>{
        'limit': limit,
        'offset': offset,
      };
      if (type != null) queryParams['type'] = type;

      final response = await _apiClient.get(
        '/airtime-data/transactions',
        queryParameters: queryParams,
      );
      final data = response['data'] as Map<String, dynamic>;
      final transactions = data['transactions'] as List<dynamic>;
      return transactions.map((item) => item as Map<String, dynamic>).toList();
    } catch (e) {
      throw Exception('Failed to get transactions: $e');
    }
  }
}


