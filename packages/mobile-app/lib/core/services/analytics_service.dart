import '../network/api_client.dart';
import 'organizer_service.dart';

class AnalyticsService {
  // Safe parsing helpers
  int _parseInt(dynamic value) {
    if (value == null) return 0;
    if (value is int) return value;
    if (value is num) return value.toInt();
    if (value is String) {
      return int.tryParse(value) ?? 0;
    }
    return 0;
  }

  double _parseDouble(dynamic value) {
    if (value == null) return 0.0;
    if (value is double) return value;
    if (value is int) return value.toDouble();
    if (value is num) return value.toDouble();
    if (value is String) {
      return double.tryParse(value) ?? 0.0;
    }
    return 0.0;
  }
  final ApiClient _apiClient = ApiClient();

  /// Get event analytics for a date range
  Future<List<Map<String, dynamic>>> getEventAnalytics(
    String eventId, {
    DateTime? startDate,
    DateTime? endDate,
  }) async {
    try {
      final queryParams = <String, dynamic>{};
      if (startDate != null) {
        queryParams['startDate'] = startDate.toIso8601String().split('T')[0];
      }
      if (endDate != null) {
        queryParams['endDate'] = endDate.toIso8601String().split('T')[0];
      }

      final response = await _apiClient.get(
        '/analytics/events/$eventId',
        queryParameters: queryParams,
      );
      final data = response['data'] as List<dynamic>;
      return data.map((item) => item as Map<String, dynamic>).toList();
    } catch (e) {
      throw Exception('Failed to get event analytics: $e');
    }
  }

  /// Get real-time statistics for an event
  Future<Map<String, dynamic>> getRealTimeStats(String eventId) async {
    try {
      final response = await _apiClient.get('/analytics/events/$eventId/realtime');
      return response['data'] as Map<String, dynamic>;
    } catch (e) {
      throw Exception('Failed to get real-time stats: $e');
    }
  }

  /// Get traffic sources for an event
  Future<List<Map<String, dynamic>>> getTrafficSources(
    String eventId, {
    DateTime? startDate,
    DateTime? endDate,
  }) async {
    try {
      final queryParams = <String, dynamic>{};
      if (startDate != null) {
        queryParams['startDate'] = startDate.toIso8601String().split('T')[0];
      }
      if (endDate != null) {
        queryParams['endDate'] = endDate.toIso8601String().split('T')[0];
      }

      final response = await _apiClient.get(
        '/analytics/events/$eventId/traffic-sources',
        queryParameters: queryParams,
      );
      final data = response['data'] as List<dynamic>;
      return data.map((item) => item as Map<String, dynamic>).toList();
    } catch (e) {
      throw Exception('Failed to get traffic sources: $e');
    }
  }

  /// Get trend data for a specific metric
  Future<List<Map<String, dynamic>>> getEventTrends(
    String eventId,
    String metric, {
    String period = 'daily',
    DateTime? startDate,
    DateTime? endDate,
  }) async {
    try {
      final queryParams = <String, dynamic>{
        'metric': metric,
        'period': period,
      };
      if (startDate != null) {
        queryParams['startDate'] = startDate.toIso8601String().split('T')[0];
      }
      if (endDate != null) {
        queryParams['endDate'] = endDate.toIso8601String().split('T')[0];
      }

      final response = await _apiClient.get(
        '/analytics/events/$eventId/trends',
        queryParameters: queryParams,
      );
      final data = response['data'] as List<dynamic>;
      return data.map((item) => item as Map<String, dynamic>).toList();
    } catch (e) {
      throw Exception('Failed to get event trends: $e');
    }
  }

  /// Get overall analytics for all organizer events
  Future<Map<String, dynamic>> getOverallAnalytics({
    DateTime? startDate,
    DateTime? endDate,
  }) async {
    try {
      // Get all organizer events first
      final organizerService = OrganizerService();
      final events = await organizerService.getMyEvents();

      if (events.isEmpty) {
        return {
          'total_events': 0,
          'total_views': 0,
          'total_sales': 0,
          'total_revenue': 0.0,
          'total_bookmarks': 0,
          'total_shares': 0,
          'events': [],
        };
      }

      // Aggregate analytics from all events
      int totalViews = 0;
      int totalSales = 0;
      double totalRevenue = 0.0;
      int totalBookmarks = 0;
      int totalShares = 0;
      final List<Map<String, dynamic>> eventAnalytics = [];

      for (final event in events) {
        final eventId = event['id'] as String;
        
        try {
          // Get analytics for this event
          final analytics = await getEventAnalytics(
            eventId,
            startDate: startDate,
            endDate: endDate,
          );

          // Get real-time stats for current bookmark count
          final realTimeStats = await getRealTimeStats(eventId);
          
          // Sum up metrics with safe parsing (for date range)
          int eventViews = 0;
          int eventSales = 0;
          double eventRevenue = 0.0;
          int eventShares = 0;
          
          for (final day in analytics) {
            eventViews += _parseInt(day['views']);
            eventSales += _parseInt(day['ticket_sales']);
            eventRevenue += _parseDouble(day['revenue']);
            eventShares += _parseInt(day['shares']);
          }
          
          // Use current bookmark count from real-time stats (not aggregated)
          final currentBookmarks = _parseInt(realTimeStats['bookmarks']);
          
          // Add to totals
          totalViews += eventViews > 0 ? eventViews : _parseInt(realTimeStats['views']);
          totalSales += eventSales > 0 ? eventSales : _parseInt(realTimeStats['purchases']);
          totalRevenue += eventRevenue > 0 ? eventRevenue : _parseDouble(event['total_revenue'] ?? 0);
          totalBookmarks += currentBookmarks; // Always use current count
          totalShares += eventShares > 0 ? eventShares : _parseInt(realTimeStats['shares']);
          
          eventAnalytics.add({
            'event_id': eventId,
            'event_title': event['title'] as String? ?? '',
            'cover_image': event['cover_image_url'] as String? ?? '',
            'views': eventViews > 0 ? eventViews : _parseInt(realTimeStats['views']),
            'sales': eventSales > 0 ? eventSales : _parseInt(realTimeStats['purchases']),
            'revenue': eventRevenue > 0 ? eventRevenue : _parseDouble(event['total_revenue'] ?? 0),
            'bookmarks': currentBookmarks, // Always use current count
            'shares': eventShares > 0 ? eventShares : _parseInt(realTimeStats['shares']),
          });
        } catch (e) {
          // If analytics fail for one event, continue with others
          print('Error getting analytics for event $eventId: $e');
        }
      }

      return {
        'total_events': events.length,
        'total_views': totalViews,
        'total_sales': totalSales,
        'total_revenue': totalRevenue,
        'total_bookmarks': totalBookmarks,
        'total_shares': totalShares,
        'events': eventAnalytics,
      };
    } catch (e) {
      throw Exception('Failed to get overall analytics: $e');
    }
  }
}

