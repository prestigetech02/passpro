import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../services/notification_service.dart';

final notificationServiceProvider = Provider<NotificationService>((ref) => NotificationService());

class NotificationsState {
  final List<Map<String, dynamic>> notifications;
  final int unreadCount;
  final bool isLoading;
  final String? error;
  final DateTime? lastFetched;
  final bool isRefreshing;

  NotificationsState({
    this.notifications = const [],
    this.unreadCount = 0,
    this.isLoading = false,
    this.error,
    this.lastFetched,
    this.isRefreshing = false,
  });

  NotificationsState copyWith({
    List<Map<String, dynamic>>? notifications,
    int? unreadCount,
    bool? isLoading,
    String? error,
    DateTime? lastFetched,
    bool? isRefreshing,
    bool clearError = false,
  }) {
    return NotificationsState(
      notifications: notifications ?? this.notifications,
      unreadCount: unreadCount ?? this.unreadCount,
      isLoading: isLoading ?? this.isLoading,
      error: clearError ? null : (error ?? this.error),
      lastFetched: lastFetched ?? this.lastFetched,
      isRefreshing: isRefreshing ?? this.isRefreshing,
    );
  }

  bool get isCacheStale {
    if (lastFetched == null) return true;
    final now = DateTime.now();
    final difference = now.difference(lastFetched!);
    return difference.inMinutes > 5; // Cache expires after 5 minutes
  }
}

class NotificationsNotifier extends StateNotifier<NotificationsState> {
  final NotificationService _notificationService;

  NotificationsNotifier(this._notificationService) : super(NotificationsState());

  Future<void> loadNotifications({bool forceRefresh = false}) async {
    if (state.isLoading && !forceRefresh) return;
    if (!forceRefresh && !state.isCacheStale && state.notifications.isNotEmpty) {
      // Use cache, but refresh in background
      _refreshInBackground();
      return;
    }

    state = state.copyWith(isLoading: true, clearError: true, isRefreshing: forceRefresh);

    try {
      final response = await _notificationService.getNotifications();
      // Service returns: { notifications: [...], pagination: {...} }
      final notifications = (response['notifications'] as List? ?? [])
          .cast<Map<String, dynamic>>();
      // Calculate unread count from notifications
      final unreadCount = notifications
          .where((n) => n['read'] != true && n['read'] != 1)
          .length;

      state = state.copyWith(
        notifications: notifications,
        unreadCount: unreadCount,
        isLoading: false,
        lastFetched: DateTime.now(),
        isRefreshing: false,
      );
    } catch (e) {
      state = state.copyWith(
        isLoading: false,
        error: e.toString(),
        isRefreshing: false,
      );
    }
  }

  Future<void> _refreshInBackground() async {
    if (state.isRefreshing) return;
    state = state.copyWith(isRefreshing: true);
    try {
      final response = await _notificationService.getNotifications();
      // Service returns: { notifications: [...], pagination: {...} }
      final notifications = (response['notifications'] as List? ?? [])
          .cast<Map<String, dynamic>>();
      // Calculate unread count from notifications
      final unreadCount = notifications
          .where((n) => n['read'] != true && n['read'] != 1)
          .length;

      state = state.copyWith(
        notifications: notifications,
        unreadCount: unreadCount,
        lastFetched: DateTime.now(),
        isRefreshing: false,
      );
    } catch (e) {
      // Log error but don't change main state if background refresh fails
      print('Background refresh failed for notifications: $e');
      state = state.copyWith(isRefreshing: false);
    }
  }

  Future<void> refreshNotifications() async {
    await loadNotifications(forceRefresh: true);
  }

  Future<void> markAsRead(String notificationId) async {
    try {
      await _notificationService.markAsRead(notificationId);
      
      // Update local state
      final updatedNotifications = state.notifications.map((notification) {
        if (notification['id'] == notificationId) {
          return {...notification, 'read': true};
        }
        return notification;
      }).toList();

      final newUnreadCount = state.unreadCount > 0 ? state.unreadCount - 1 : 0;

      state = state.copyWith(
        notifications: updatedNotifications,
        unreadCount: newUnreadCount,
      );
    } catch (e) {
      print('Failed to mark notification as read: $e');
      // Optionally show error to user
    }
  }

  Future<void> markAllAsRead() async {
    try {
      await _notificationService.markAllAsRead();
      
      // Update local state
      final updatedNotifications = state.notifications.map((notification) {
        return {...notification, 'read': true};
      }).toList();

      state = state.copyWith(
        notifications: updatedNotifications,
        unreadCount: 0,
      );
    } catch (e) {
      print('Failed to mark all notifications as read: $e');
      // Optionally show error to user
    }
  }

  Future<void> deleteNotification(String notificationId) async {
    try {
      await _notificationService.deleteNotification(notificationId);
      
      // Update local state
      final updatedNotifications = state.notifications.where((notification) {
        return notification['id'] != notificationId;
      }).toList();

      // Update unread count if deleted notification was unread
      final deletedNotification = state.notifications.firstWhere(
        (n) => n['id'] == notificationId,
        orElse: () => {},
      );
      final wasUnread = deletedNotification['read'] == false || deletedNotification['read'] == 0;
      final newUnreadCount = wasUnread && state.unreadCount > 0 
          ? state.unreadCount - 1 
          : state.unreadCount;

      state = state.copyWith(
        notifications: updatedNotifications,
        unreadCount: newUnreadCount,
      );
    } catch (e) {
      print('Failed to delete notification: $e');
      // Optionally show error to user
      rethrow;
    }
  }

  Future<void> refreshUnreadCount() async {
    try {
      final count = await _notificationService.getUnreadCount();
      state = state.copyWith(unreadCount: count);
    } catch (e) {
      print('Failed to refresh unread count: $e');
    }
  }
}

final notificationsProvider = StateNotifierProvider<NotificationsNotifier, NotificationsState>((ref) {
  return NotificationsNotifier(ref.watch(notificationServiceProvider));
});

