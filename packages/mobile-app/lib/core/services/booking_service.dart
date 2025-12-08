import '../network/api_client.dart';
import 'dart:io';
import 'package:path_provider/path_provider.dart';
import 'package:path/path.dart' as path;
import 'package:open_file/open_file.dart';
import 'package:dio/dio.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import '../constants/app_constants.dart';

class BookingService {
  final ApiClient _apiClient = ApiClient();

  /// Book tickets for an event
  Future<Map<String, dynamic>> bookTickets({
    required String eventId,
    required List<Map<String, dynamic>> ticketSelections,
    String paymentProvider = 'paystack',
    String? paymentMethod, // 'wallet' or null (defaults to gateway)
    int? pointsToUse,
  }) async {
    try {
      final data = {
        'event_id': eventId,
        'ticket_selections': ticketSelections,
        'payment_provider': paymentProvider,
      };
      
      // Add payment method if wallet is selected
      if (paymentMethod == 'wallet') {
        data['payment_method'] = 'wallet';
      }
      
      if (pointsToUse != null && pointsToUse > 0) {
        data['points_to_use'] = pointsToUse;
      }
      
      final response = await _apiClient.post(
        '/bookings',
        data: data,
      );
      
      // Check if response has data
      if (response.containsKey('data')) {
        return response['data'] as Map<String, dynamic>;
      }
      
      // If no data key, return the whole response (might be an error)
      return Map<String, dynamic>.from(response);
    } catch (e) {
      print('BookingService error: $e');
      rethrow;
    }
  }

  /// Confirm booking after payment
  Future<Map<String, dynamic>> confirmBooking({
    required String transactionReference,
    String? paymentStatus,
    String? paymentProvider,
  }) async {
    try {
      final response = await _apiClient.post(
        '/bookings/confirm',
        data: {
          'transaction_reference': transactionReference,
          if (paymentStatus != null) 'payment_status': paymentStatus,
          if (paymentProvider != null) 'payment_provider': paymentProvider,
        },
      );
      return response['data'] as Map<String, dynamic>;
    } catch (e) {
      throw Exception('Failed to confirm booking: $e');
    }
  }

  /// Get user's bookings
  Future<List<Map<String, dynamic>>> getMyBookings() async {
    try {
      final response = await _apiClient.get('/bookings');
      return (response['data'] as List).cast<Map<String, dynamic>>();
    } catch (e) {
      throw Exception('Failed to get bookings: $e');
    }
  }

  /// Get booking by ID
  Future<Map<String, dynamic>> getBooking(String bookingId) async {
    try {
      final response = await _apiClient.get('/bookings/$bookingId');
      return response['data'] as Map<String, dynamic>;
    } catch (e) {
      throw Exception('Failed to get booking: $e');
    }
  }

  /// Verify payment status with Paystack
  Future<Map<String, dynamic>> verifyPayment({
    required String reference,
    String provider = 'paystack',
  }) async {
    try {
      final response = await _apiClient.get('/payments/verify/$reference', queryParameters: {
        'provider': provider,
      });
      return response['data'] as Map<String, dynamic>;
    } catch (e) {
      throw Exception('Failed to verify payment: $e');
    }
  }

  /// Get transaction status from database (checks if webhook processed it)
  Future<Map<String, dynamic>> getTransactionStatus({
    required String reference,
  }) async {
    try {
      print('📡 Calling getTransactionStatus for reference: $reference');
      final response = await _apiClient.get('/payments/transaction/$reference');
      print('📡 getTransactionStatus response: $response');
      
      if (response.containsKey('data')) {
        final data = response['data'] as Map<String, dynamic>;
        print('📡 Transaction status data: $data');
        return data;
      } else {
        print('⚠️ Response does not contain data key: $response');
        throw Exception('Invalid response format: missing data key');
      }
    } catch (e) {
      print('❌ getTransactionStatus error: $e');
      print('❌ Error type: ${e.runtimeType}');
      rethrow;
    }
  }

  /// Download ticket as PDF
  Future<String> downloadTicketPDF(
    String bookingId, {
    Function(double progress)? onProgress,
  }) async {
    try {
      // Get download directory
      final directory = await getApplicationDocumentsDirectory();
      final downloadPath = path.join(directory.path, 'downloads');
      
      // Create downloads directory if it doesn't exist
      final downloadDir = Directory(downloadPath);
      if (!await downloadDir.exists()) {
        await downloadDir.create(recursive: true);
      }

      // Get token for authentication (optional since endpoint is public, but good to include)
      final storage = const FlutterSecureStorage();
      final token = await storage.read(key: AppConstants.accessTokenKey);
      
      // Create Dio instance for file download
      final dio = Dio();
      if (token != null) {
        dio.options.headers['Authorization'] = 'Bearer $token';
      }
      
      // Get base URL
      final baseUrl = AppConstants.apiBaseUrl;
      final downloadUrl = '$baseUrl/bookings/$bookingId/download';
      
      // File path
      final fileName = 'ticket_$bookingId.pdf';
      final filePath = path.join(downloadPath, fileName);
      
      // Download file
      await dio.download(
        downloadUrl,
        filePath,
        options: Options(
          responseType: ResponseType.stream,
          followRedirects: true,
          validateStatus: (status) => status! < 500,
        ),
        onReceiveProgress: (received, total) {
          if (total != -1 && onProgress != null) {
            final progress = (received / total * 100);
            onProgress(progress);
          }
        },
      );
      
      // Open the file
      await OpenFile.open(filePath);
      
      return filePath;
    } catch (e) {
      print('Download ticket PDF error: $e');
      throw Exception('Failed to download ticket PDF: ${e.toString()}');
    }
  }

  /// Share ticket via email
  Future<void> shareTicket({
    required String bookingId,
    required String recipientName,
    required String recipientEmail,
  }) async {
    try {
      final response = await _apiClient.post(
        '/bookings/$bookingId/share',
        data: {
          'recipientName': recipientName,
          'recipientEmail': recipientEmail,
        },
      );

      if (response['success'] != true) {
        throw Exception(response['message'] ?? 'Failed to share ticket');
      }
    } catch (e) {
      print('Share ticket error: $e');
      rethrow;
    }
  }
}

