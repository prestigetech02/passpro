import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/foundation.dart';

/// Background message handler (must be top-level function)
@pragma('vm:entry-point')
Future<void> firebaseMessagingBackgroundHandler(RemoteMessage message) async {
  await Firebase.initializeApp();
  debugPrint('Handling a background message: ${message.messageId}');
  debugPrint('Message data: ${message.data}');
  debugPrint('Message notification: ${message.notification?.title}');
}

class FCMService {
  static final FCMService _instance = FCMService._internal();
  factory FCMService() => _instance;
  FCMService._internal();

  final FirebaseMessaging _firebaseMessaging = FirebaseMessaging.instance;
  
  String? _currentToken;
  bool _initialized = false;

  /// Initialize FCM service
  Future<void> initialize() async {
    if (_initialized) return;

    try {
      // Request notification permissions (with timeout)
      NotificationSettings? settings;
      try {
        settings = await _firebaseMessaging.requestPermission(
          alert: true,
          badge: true,
          sound: true,
          provisional: false,
        ).timeout(const Duration(seconds: 5));
        debugPrint('User granted permission: ${settings.authorizationStatus}');
      } catch (e) {
        debugPrint('⚠️ Permission request timeout/error: $e');
        // Continue without permissions
      }

      // Get FCM token (with timeout and error handling)
      try {
        _currentToken = await _firebaseMessaging.getToken().timeout(
          const Duration(seconds: 10),
          onTimeout: () {
            debugPrint('⚠️ FCM token retrieval timeout');
            return null;
          },
        );
        debugPrint('FCM Token: $_currentToken');
      } catch (e) {
        debugPrint('⚠️ FCM token retrieval error: $e');
        // Continue initialization even if token fails
      }

      // Listen for token refresh
      _firebaseMessaging.onTokenRefresh.listen((newToken) {
        debugPrint('FCM Token refreshed: $newToken');
        _currentToken = newToken;
        // TODO: Update token in backend when it refreshes
      });

      // Handle foreground messages
      FirebaseMessaging.onMessage.listen(_handleForegroundMessage);

      // Handle notification taps when app is in background
      FirebaseMessaging.onMessageOpenedApp.listen(_handleNotificationTap);

      // Check if app was opened from a notification (with timeout)
      try {
        RemoteMessage? initialMessage = await _firebaseMessaging.getInitialMessage().timeout(
          const Duration(seconds: 2),
        );
        if (initialMessage != null) {
          _handleNotificationTap(initialMessage);
        }
      } catch (e) {
        debugPrint('⚠️ Error checking initial message: $e');
      }

      // Set background message handler
      FirebaseMessaging.onBackgroundMessage(firebaseMessagingBackgroundHandler);

      _initialized = true;
      debugPrint('✅ FCM Service initialized successfully');
    } catch (e) {
      debugPrint('❌ FCM initialization error: $e');
      // Mark as initialized anyway to prevent retry loops
      _initialized = true;
    }
  }

  /// Handle foreground messages
  void _handleForegroundMessage(RemoteMessage message) {
    debugPrint('Got a message whilst in the foreground!');
    debugPrint('Message data: ${message.data}');
    
    if (message.notification != null) {
      debugPrint('Message notification: ${message.notification?.title}');
      debugPrint('Message body: ${message.notification?.body}');
      
      // In foreground, notifications are handled automatically by the system
      // You can show a custom in-app notification here if needed
    }
  }

  /// Handle notification tap
  void _handleNotificationTap(RemoteMessage message) {
    debugPrint('Notification tapped: ${message.messageId}');
    debugPrint('Notification data: ${message.data}');
    
    // Handle navigation based on notification type
    final notificationType = message.data['type'];
    switch (notificationType) {
      case 'login_alert':
        // Navigate to security settings
        debugPrint('Login alert notification tapped');
        break;
      case 'event':
        // Navigate to event details
        final eventId = message.data['event_id'];
        debugPrint('Event notification tapped: $eventId');
        break;
      case 'ticket':
        // Navigate to ticket details
        final ticketId = message.data['ticket_id'];
        debugPrint('Ticket notification tapped: $ticketId');
        break;
      case 'support_ticket_reply':
        // Navigate to support ticket details
        final ticketId = message.data['ticketId'];
        debugPrint('Support ticket reply notification tapped: $ticketId');
        break;
      default:
        debugPrint('Unknown notification type: $notificationType');
    }
  }

  /// Get current FCM token
  String? getToken() => _currentToken;

  /// Request new FCM token
  Future<String?> refreshToken() async {
    try {
      _currentToken = await _firebaseMessaging.getToken();
      debugPrint('FCM Token refreshed: $_currentToken');
      return _currentToken;
    } catch (e) {
      debugPrint('Error refreshing FCM token: $e');
      return null;
    }
  }

  /// Subscribe to a topic
  Future<void> subscribeToTopic(String topic) async {
    try {
      await _firebaseMessaging.subscribeToTopic(topic);
      debugPrint('Subscribed to topic: $topic');
    } catch (e) {
      debugPrint('Error subscribing to topic: $e');
    }
  }

  /// Unsubscribe from a topic
  Future<void> unsubscribeFromTopic(String topic) async {
    try {
      await _firebaseMessaging.unsubscribeFromTopic(topic);
      debugPrint('Unsubscribed from topic: $topic');
    } catch (e) {
      debugPrint('Error unsubscribing from topic: $e');
    }
  }

  /// Check if FCM is initialized
  bool get isInitialized => _initialized;
}
