import '../network/api_client.dart';

class NotificationService {
  final ApiClient _apiClient = ApiClient();

  /// Get all notifications for the authenticated user
  Future<Map<String, dynamic>> getNotifications({
    bool? read,
    String? type,
    int limit = 50,
    int offset = 0,
  }) async {
    try {
      final queryParams = <String, dynamic>{
        'limit': limit,
        'offset': offset,
      };
      if (read != null) {
        queryParams['read'] = read.toString();
      }
      if (type != null) {
        queryParams['type'] = type;
      }

      final response = await _apiClient.get('/notifications', queryParameters: queryParams);
      // Laravel returns: { success: true, data: [...], pagination: {...} }
      // Return the data as a map with notifications array
      final notifications = response['data'] as List? ?? [];
      final pagination = response['pagination'] as Map<String, dynamic>? ?? {};
      
      return {
        'notifications': notifications,
        'pagination': pagination,
      };
    } catch (e) {
      throw Exception('Failed to get notifications: $e');
    }
  }

  /// Get unread notification count
  Future<int> getUnreadCount() async {
    try {
      final response = await _apiClient.get('/notifications/unread-count');
      // Laravel returns: { success: true, data: { unread_count: X } }
      final data = response['data'] as Map<String, dynamic>? ?? {};
      return (data['unread_count'] ?? data['unreadCount'] ?? 0) as int;
    } catch (e) {
      throw Exception('Failed to get unread count: $e');
    }
  }

  /// Mark a notification as read
  Future<void> markAsRead(String notificationId) async {
    try {
      await _apiClient.put('/notifications/$notificationId/read');
    } catch (e) {
      throw Exception('Failed to mark notification as read: $e');
    }
  }

  /// Mark all notifications as read
  Future<void> markAllAsRead() async {
    try {
      await _apiClient.put('/notifications/read-all');
    } catch (e) {
      throw Exception('Failed to mark all notifications as read: $e');
    }
  }

  /// Delete a notification
  Future<void> deleteNotification(String notificationId) async {
    try {
      await _apiClient.delete('/notifications/$notificationId');
    } catch (e) {
      throw Exception('Failed to delete notification: $e');
    }
  }
}

