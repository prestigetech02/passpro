import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile_app/core/theme/app_theme.dart';
import 'package:mobile_app/core/providers/notifications_provider.dart';
import 'package:mobile_app/features/community/presentation/screens/event_community_screen.dart';
import 'package:mobile_app/features/tickets/presentation/screens/my_tickets_screen.dart';
import 'package:intl/intl.dart';

class NotificationsScreen extends ConsumerStatefulWidget {
  const NotificationsScreen({super.key});

  @override
  ConsumerState<NotificationsScreen> createState() => _NotificationsScreenState();
}

class _NotificationsScreenState extends ConsumerState<NotificationsScreen> {
  bool _hasLoaded = false;

  // Map notification types to icons and colors
  IconData _getNotificationIcon(String type) {
    switch (type) {
      case 'event_reminder':
        return Icons.event;
      case 'ticket_purchased':
      case 'ticket_sold':
        return Icons.confirmation_number;
      case 'event_updated':
        return Icons.update;
      case 'new_message':
        return Icons.chat_bubble_outline;
      case 'community_message':
        return Icons.chat_bubble_outline;
      case 'community_mention':
        return Icons.alternate_email;
      case 'community_member_joined':
        return Icons.group_add;
      case 'follow':
        return Icons.person_add;
      case 'achievement':
        return Icons.emoji_events;
      default:
        return Icons.notifications;
    }
  }

  Color _getNotificationColor(String type) {
    switch (type) {
      case 'event_reminder':
        return AppTheme.primaryColor;
      case 'ticket_purchased':
      case 'ticket_sold':
        return AppTheme.successColor;
      case 'event_updated':
        return AppTheme.warningColor;
      case 'new_message':
      case 'community_message':
        return AppTheme.primaryColor;
      case 'community_mention':
        return AppTheme.accentColor;
      case 'community_member_joined':
        return AppTheme.successColor;
      case 'follow':
        return AppTheme.accentColor;
      case 'achievement':
        return AppTheme.primaryColor;
      default:
        return AppTheme.textSecondary;
    }
  }

  String _formatTime(DateTime time) {
    final now = DateTime.now();
    final difference = now.difference(time);

    if (difference.inMinutes < 1) {
      return 'Just now';
    } else if (difference.inMinutes < 60) {
      return '${difference.inMinutes}m ago';
    } else if (difference.inHours < 24) {
      return '${difference.inHours}h ago';
    } else if (difference.inDays < 7) {
      return '${difference.inDays}d ago';
    } else {
      return DateFormat('MMM d, yyyy').format(time);
    }
  }

  DateTime? _parseDateTime(dynamic dateValue) {
    if (dateValue == null) return null;
    if (dateValue is DateTime) return dateValue;
    if (dateValue is String) {
      try {
        return DateTime.parse(dateValue);
      } catch (e) {
        return null;
      }
    }
    return null;
  }

  void _handleNotificationTap(Map<String, dynamic> notification) {
    final type = notification['type'] as String? ?? '';
    final data = notification['data'] as Map<String, dynamic>? ?? {};
    
    // Handle community-related notifications
    if (type == 'community_message' || 
        type == 'community_mention' || 
        type == 'community_member_joined') {
      final eventId = data['eventId'] as String? ?? notification['eventId'] as String?;
      final eventTitle = data['eventTitle'] as String? ?? notification['eventTitle'] as String?;
      
      if (eventId != null && eventTitle != null) {
        Navigator.push(
          context,
          MaterialPageRoute(
            builder: (context) => EventCommunityScreen(
              eventId: eventId,
              eventTitle: eventTitle,
              initialMemberCount: 0,
            ),
          ),
        );
        return;
      }
    }
    
    // Handle ticket purchased notification
    if (type == 'ticket_purchased') {
      final eventId = data['eventId'] as String?;
      if (eventId != null) {
        Navigator.push(
          context,
          MaterialPageRoute(
            builder: (context) => MyTicketsScreen(),
          ),
        );
        return;
      }
    }

    // Handle ticket sold notification (for organizers)
    if (type == 'ticket_sold') {
      final eventId = data['eventId'] as String?;
      if (eventId != null) {
        // Navigate to event details or organizer dashboard
        // For now, just navigate to My Tickets or show a message
        Navigator.push(
          context,
          MaterialPageRoute(
            builder: (context) => MyTicketsScreen(),
          ),
        );
        return;
      }
    }

    // Handle event reminder
    if (type == 'event_reminder') {
      final eventId = data['eventId'] as String?;
      if (eventId != null) {
        // TODO: Fetch event details from API and navigate
        // For now, just show a message
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Event reminder: ${data['eventTitle'] ?? 'Event'}'),
            backgroundColor: AppTheme.primaryColor,
          ),
        );
        return;
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final notificationsState = ref.watch(notificationsProvider);
    final notificationsNotifier = ref.read(notificationsProvider.notifier);

    // Load notifications on first build
    if (!_hasLoaded) {
      _hasLoaded = true;
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) {
          notificationsNotifier.loadNotifications();
        }
      });
    }

    final notifications = notificationsState.notifications;
    final unreadCount = notificationsState.unreadCount;

    return Scaffold(
      backgroundColor: Colors.white,
      appBar: AppBar(
        backgroundColor: Colors.white,
        elevation: 0,
        leading: IconButton(
          icon: const Icon(Icons.arrow_back),
          color: AppTheme.textPrimary,
          onPressed: () => Navigator.pop(context),
        ),
        leadingWidth: 48,
        title: Row(
          children: [
            Text(
              'Notifications',
              style: AppTheme.heading3.copyWith(
                color: AppTheme.textPrimary,
                fontWeight: FontWeight.bold,
              ),
            ),
            if (unreadCount > 0) ...[
              const SizedBox(width: 8),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                decoration: BoxDecoration(
                  color: AppTheme.primaryColor,
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Text(
                  '$unreadCount',
                  style: AppTheme.bodySmall.copyWith(
                    color: Colors.white,
                    fontWeight: FontWeight.w600,
                    fontSize: 12,
                  ),
                ),
              ),
            ],
          ],
        ),
        centerTitle: false,
        titleSpacing: 0,
        actions: [
          if (unreadCount > 0)
            TextButton(
              onPressed: () => notificationsNotifier.markAllAsRead(),
              child: Text(
                'Mark all read',
                style: AppTheme.bodyMedium.copyWith(
                  color: AppTheme.primaryColor,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ),
        ],
      ),
      body: notificationsState.isLoading && notifications.isEmpty
          ? const Center(
              child: CircularProgressIndicator(),
            )
          : notificationsState.error != null && notifications.isEmpty
              ? Center(
                  child: Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Icon(
                        Icons.error_outline,
                        size: 64,
                        color: AppTheme.errorColor,
                      ),
                      const SizedBox(height: 16),
                      Text(
                        'Failed to load notifications',
                        style: AppTheme.bodyLarge.copyWith(
                          color: AppTheme.textSecondary,
                        ),
                      ),
                      const SizedBox(height: 8),
                      Text(
                        notificationsState.error!,
                        style: AppTheme.bodySmall.copyWith(
                          color: AppTheme.textSecondary,
                        ),
                        textAlign: TextAlign.center,
                      ),
                      const SizedBox(height: 16),
                      ElevatedButton(
                        onPressed: () => notificationsNotifier.loadNotifications(forceRefresh: true),
                        style: ElevatedButton.styleFrom(
                          backgroundColor: AppTheme.primaryColor,
                        ),
                        child: const Text('Retry'),
                      ),
                    ],
                  ),
                )
              : notifications.isEmpty
                  ? Center(
                      child: Column(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          Icon(
                            Icons.notifications_none,
                            size: 64,
                            color: AppTheme.textSecondary.withOpacity(0.5),
                          ),
                          const SizedBox(height: 16),
                          Text(
                            'No notifications',
                            style: AppTheme.bodyLarge.copyWith(
                              color: AppTheme.textSecondary,
                            ),
                          ),
                          const SizedBox(height: 8),
                          Text(
                            'You\'re all caught up!',
                            style: AppTheme.bodyMedium.copyWith(
                              color: AppTheme.textSecondary.withOpacity(0.7),
                            ),
                          ),
                        ],
                      ),
                    )
                  : RefreshIndicator(
                      onRefresh: () => notificationsNotifier.refreshNotifications(),
                      child: Stack(
                        children: [
                          ListView.builder(
                            padding: const EdgeInsets.symmetric(vertical: 8),
                            itemCount: notifications.length,
                            itemBuilder: (context, index) {
                              final notification = notifications[index];
                              final isRead = notification['read'] == true || notification['read'] == 1;
                              final type = notification['type'] as String? ?? '';
                              final icon = _getNotificationIcon(type);
                              final color = _getNotificationColor(type);
                              final createdAt = _parseDateTime(notification['created_at']);

                              return Dismissible(
                                key: Key(notification['id'] as String? ?? index.toString()),
                                direction: DismissDirection.endToStart,
                                background: Container(
                                  alignment: Alignment.centerRight,
                                  padding: const EdgeInsets.only(right: 20),
                                  color: Colors.red,
                                  child: const Icon(
                                    Icons.delete,
                                    color: Colors.white,
                                  ),
                                ),
                                onDismissed: (direction) {
                                  notificationsNotifier.deleteNotification(notification['id'] as String);
                                },
                                child: InkWell(
                                  onTap: () {
                                    if (!isRead) {
                                      notificationsNotifier.markAsRead(notification['id'] as String);
                                    }
                                    _handleNotificationTap(notification);
                                  },
                                  child: Container(
                                    padding: const EdgeInsets.symmetric(
                                      horizontal: 20,
                                      vertical: 16,
                                    ),
                                    decoration: BoxDecoration(
                                      color: isRead ? Colors.white : AppTheme.primaryColor.withOpacity(0.05),
                                      border: Border(
                                        bottom: BorderSide(
                                          color: AppTheme.borderColor.withOpacity(0.2),
                                          width: 1,
                                        ),
                                      ),
                                    ),
                                    child: Row(
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: [
                                        // Icon
                                        Container(
                                          width: 48,
                                          height: 48,
                                          decoration: BoxDecoration(
                                            color: color.withOpacity(0.1),
                                            borderRadius: BorderRadius.circular(12),
                                          ),
                                          child: Icon(
                                            icon,
                                            color: color,
                                            size: 24,
                                          ),
                                        ),
                                        const SizedBox(width: 16),
                                        // Content
                                        Expanded(
                                          child: Column(
                                            crossAxisAlignment: CrossAxisAlignment.start,
                                            children: [
                                              Row(
                                                children: [
                                                  Expanded(
                                                    child: Text(
                                                      notification['title'] as String? ?? 'Notification',
                                                      style: AppTheme.bodyLarge.copyWith(
                                                        fontWeight: isRead ? FontWeight.w500 : FontWeight.w600,
                                                        color: AppTheme.textPrimary,
                                                      ),
                                                    ),
                                                  ),
                                                  if (!isRead)
                                                    Container(
                                                      width: 8,
                                                      height: 8,
                                                      decoration: BoxDecoration(
                                                        color: AppTheme.primaryColor,
                                                        shape: BoxShape.circle,
                                                      ),
                                                    ),
                                                ],
                                              ),
                                              const SizedBox(height: 4),
                                              Text(
                                                notification['message'] as String? ?? '',
                                                style: AppTheme.bodyMedium.copyWith(
                                                  color: AppTheme.textSecondary,
                                                  fontSize: 13,
                                                ),
                                                maxLines: 2,
                                                overflow: TextOverflow.ellipsis,
                                              ),
                                              if (createdAt != null) ...[
                                                const SizedBox(height: 8),
                                                Text(
                                                  _formatTime(createdAt),
                                                  style: AppTheme.bodySmall.copyWith(
                                                    color: AppTheme.textSecondary.withOpacity(0.7),
                                                    fontSize: 11,
                                                  ),
                                                ),
                                              ],
                                            ],
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                ),
                              );
                            },
                          ),
                          // Show subtle loading indicator at top when refreshing
                          if (notificationsState.isRefreshing)
                            Positioned(
                              top: 0,
                              left: 0,
                              right: 0,
                              child: Container(
                                height: 3,
                                child: LinearProgressIndicator(
                                  backgroundColor: Colors.transparent,
                                  valueColor: AlwaysStoppedAnimation<Color>(
                                    AppTheme.primaryColor,
                                  ),
                                ),
                              ),
                            ),
                        ],
                      ),
                    ),
    );
  }
}
