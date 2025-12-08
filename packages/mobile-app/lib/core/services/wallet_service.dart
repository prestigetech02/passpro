import '../network/api_client.dart';

class WalletService {
  final ApiClient _apiClient = ApiClient();

  /// Get wallet balance
  Future<Map<String, dynamic>> getBalance() async {
    try {
      final response = await _apiClient.get('/wallet/balance');
      return response['data'] as Map<String, dynamic>;
    } catch (e) {
      throw Exception('Failed to get wallet balance: $e');
    }
  }

  /// Get wallet transactions
  Future<List<Map<String, dynamic>>> getTransactions({
    String? type, // 'credit' or 'debit'
    String? transactionType,
    int limit = 50,
    int offset = 0,
  }) async {
    try {
      final queryParams = <String, dynamic>{
        'limit': limit,
        'offset': offset,
      };
      if (type != null) queryParams['type'] = type;
      if (transactionType != null) queryParams['transactionType'] = transactionType;

      final response = await _apiClient.get(
        '/wallet/transactions',
        queryParameters: queryParams,
      );
      final data = response['data'] as Map<String, dynamic>;
      final transactions = data['transactions'] as List<dynamic>;
      return transactions.map((item) => item as Map<String, dynamic>).toList();
    } catch (e) {
      throw Exception('Failed to get wallet transactions: $e');
    }
  }

  /// Initialize wallet deposit
  Future<Map<String, dynamic>> initializeDeposit({
    required double amount,
    String provider = 'paystack',
  }) async {
    try {
      final response = await _apiClient.post(
        '/wallet/deposit',
        data: {
          'amount': amount,
          'provider': provider,
        },
      );
      return response['data'] as Map<String, dynamic>;
    } catch (e) {
      throw Exception('Failed to initialize deposit: $e');
    }
  }

  /// Verify wallet deposit
  Future<Map<String, dynamic>> verifyDeposit({
    required String reference,
    String provider = 'paystack',
  }) async {
    try {
      final response = await _apiClient.post(
        '/wallet/verify-deposit',
        data: {
          'reference': reference,
          'provider': provider,
        },
      );
      return response['data'] as Map<String, dynamic>;
    } catch (e) {
      throw Exception('Failed to verify deposit: $e');
    }
  }

  /// Get wallet settings
  Future<Map<String, dynamic>> getSettings() async {
    try {
      final response = await _apiClient.get('/wallet/settings');
      return response['data'] as Map<String, dynamic>;
    } catch (e) {
      throw Exception('Failed to get wallet settings: $e');
    }
  }

  /// Request withdrawal (for organizers)
  Future<Map<String, dynamic>> requestWithdrawal({
    required double amount,
    required String accountNumber,
    required String accountName,
    required String bankName,
  }) async {
    try {
      final response = await _apiClient.post(
        '/wallet/withdraw',
        data: {
          'amount': amount,
          'account_number': accountNumber,
          'account_name': accountName,
          'bank_name': bankName,
        },
      );
      return response['data'] as Map<String, dynamic>;
    } catch (e) {
      throw Exception('Failed to request withdrawal: $e');
    }
  }

  /// Convert PassPoints to wallet balance (1 PassPoint = 1 Naira)
  Future<Map<String, dynamic>> convertPointsToWallet({
    required double amount,
  }) async {
    try {
      final response = await _apiClient.post(
        '/wallet/convert-points',
        data: {
          'amount': amount,
        },
      );
      return response['data'] as Map<String, dynamic>;
    } catch (e) {
      throw Exception('Failed to convert PassPoints: $e');
    }
  }
}

