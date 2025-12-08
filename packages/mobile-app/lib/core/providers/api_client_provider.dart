import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile_app/core/network/api_client.dart';
import 'package:mobile_app/core/constants/app_constants.dart';

final apiClientProvider = Provider<ApiClient>((ref) {
  // Force evaluation of baseUrl to ensure it's correct
  final baseUrl = AppConstants.baseUrl;
  final apiBaseUrl = AppConstants.apiBaseUrl;
  print('🔧 apiClientProvider: baseUrl=$baseUrl, apiBaseUrl=$apiBaseUrl');
  
  // Validate URL before creating ApiClient
  if (!apiBaseUrl.startsWith('http://') && !apiBaseUrl.startsWith('https://')) {
    throw Exception('Invalid apiBaseUrl: $apiBaseUrl. Must start with http:// or https://');
  }
  
  return ApiClient();
});

