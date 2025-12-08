import 'dart:convert';
import 'package:dio/dio.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import '../constants/app_constants.dart';

class ApiClient {
  late Dio _dio;
  final FlutterSecureStorage _storage = const FlutterSecureStorage();

  ApiClient() {
    final baseUrl = AppConstants.apiBaseUrl;
    // Debug: Print the base URL to verify it's correct
    print('🔧 ApiClient initialized with baseUrl: $baseUrl');
    
    // Validate URL format
    if (!baseUrl.startsWith('http://') && !baseUrl.startsWith('https://')) {
      throw Exception('Invalid baseUrl: $baseUrl. Must start with http:// or https://');
    }
    
    _dio = Dio(
      BaseOptions(
        baseUrl: baseUrl,
        connectTimeout: AppConstants.connectionTimeout,
        receiveTimeout: AppConstants.apiTimeout,
        sendTimeout: AppConstants.sendTimeout,
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
        },
      ),
    );

    _dio.interceptors.add(
      InterceptorsWrapper(
        onRequest: (options, handler) async {
          // Debug logging
          print('🌐 API Request: ${options.method} ${options.baseUrl}${options.path}');
          print('📦 Request Data: ${options.data}');
          
          final token = await _storage.read(key: AppConstants.accessTokenKey);
          if (token != null) {
            options.headers['Authorization'] = 'Bearer $token';
          }
          return handler.next(options);
        },
        onError: (error, handler) {
          // Debug logging
          print('❌ API Error: ${error.requestOptions.method} ${error.requestOptions.baseUrl}${error.requestOptions.path}');
          print('📊 Status Code: ${error.response?.statusCode}');
          print('📄 Response Data: ${error.response?.data}');
          print('🔗 Full URL: ${error.requestOptions.uri}');
          
          if (error.response?.statusCode == 401) {
            // Handle unauthorized
            _storage.delete(key: AppConstants.accessTokenKey);
            _storage.delete(key: AppConstants.refreshTokenKey);
          }
          return handler.next(error);
        },
      ),
    );
  }

  Dio get dio => _dio;

  Future<Map<String, dynamic>> get(String path, {Map<String, dynamic>? queryParameters}) async {
    try {
      final response = await _dio.get(path, queryParameters: queryParameters);
      return response.data;
    } on DioException catch (e) {
      throw _handleError(e);
    }
  }

  Future<Map<String, dynamic>> post(String path, {dynamic data}) async {
    try {
      final response = await _dio.post(path, data: data);
      return response.data;
    } on DioException catch (e) {
      throw _handleError(e);
    }
  }

  Future<Map<String, dynamic>> put(String path, {dynamic data}) async {
    try {
      final response = await _dio.put(path, data: data);
      return response.data;
    } on DioException catch (e) {
      throw _handleError(e);
    }
  }

  Future<Map<String, dynamic>> delete(String path) async {
    try {
      final response = await _dio.delete(path);
      return response.data;
    } on DioException catch (e) {
      throw _handleError(e);
    }
  }

  /// Post multipart form data (for file uploads)
  Future<Map<String, dynamic>> postMultipart(
    String path, {
    required FormData formData,
  }) async {
    try {
      final token = await _storage.read(key: AppConstants.accessTokenKey);
      final headers = <String, dynamic>{};
      if (token != null) {
        headers['Authorization'] = 'Bearer $token';
      }
      
      final response = await _dio.post(
        path,
        data: formData,
        options: Options(
          headers: headers,
          // Don't set Content-Type - Dio sets it automatically for FormData
        ),
      );
      return response.data;
    } on DioException catch (e) {
      throw _handleError(e);
    }
  }

  /// Put multipart form data (for file uploads with updates)
  Future<Map<String, dynamic>> putMultipart(
    String path, {
    required FormData formData,
  }) async {
    try {
      final token = await _storage.read(key: AppConstants.accessTokenKey);
      final headers = <String, dynamic>{};
      if (token != null) {
        headers['Authorization'] = 'Bearer $token';
      }
      
      final response = await _dio.put(
        path,
        data: formData,
        options: Options(
          headers: headers,
          // Don't set Content-Type - Dio sets it automatically for FormData
        ),
      );
      return response.data;
    } on DioException catch (e) {
      throw _handleError(e);
    }
  }

  String _handleError(DioException error) {
    if (error.response != null) {
      final data = error.response?.data;
      if (data is Map<String, dynamic>) {
        // For cooldown errors (429), throw the full error object so we can access cooldownRemaining
        if (error.response?.statusCode == 429) {
          throw error; // Re-throw to preserve response data
        }
        
        // Log full error for debugging
        print('API Error Response: ${jsonEncode(data)}');
        
        // Build detailed error message
        String errorMessage = data['message'] ?? 'An error occurred';
        
        // Add validation errors if present
        if (data['errors'] != null && data['errors'] is List) {
          final errors = data['errors'] as List;
          if (errors.isNotEmpty) {
            final firstError = errors[0];
            if (firstError is Map) {
              errorMessage = firstError['msg'] ?? firstError['message'] ?? errorMessage;
            } else if (firstError is String) {
              errorMessage = firstError;
            }
          }
        }
        
        return errorMessage;
      }
      return 'An error occurred';
    } else {
      return error.message ?? 'Network error occurred';
    }
  }
}

