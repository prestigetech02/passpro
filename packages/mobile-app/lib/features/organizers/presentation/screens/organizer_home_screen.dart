import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile_app/core/theme/app_theme.dart';
import 'package:mobile_app/core/providers/auth_provider.dart';
import 'package:mobile_app/core/providers/organizers_provider.dart';
import 'package:mobile_app/core/utils/event_mapper.dart';
import 'package:mobile_app/features/events/presentation/widgets/upcoming_event_card.dart';
import 'package:mobile_app/features/organizers/presentation/screens/organizer_event_details_screen.dart';
import 'package:mobile_app/features/organizers/presentation/screens/organizer_analytics_screen.dart';
import 'package:mobile_app/features/organizers/presentation/screens/organizer_wallet_screen.dart';
import 'package:mobile_app/features/organizers/presentation/screens/organizer_bills_screen.dart';
import 'package:mobile_app/features/events/presentation/screens/create_event/create_event_wizard_screen.dart';
import 'package:mobile_app/features/notifications/presentation/screens/notifications_screen.dart';
import 'package:mobile_app/core/providers/notifications_provider.dart';

class OrganizerHomeScreen extends ConsumerStatefulWidget {
  const OrganizerHomeScreen({super.key});

  @override
  ConsumerState<OrganizerHomeScreen> createState() => _OrganizerHomeScreenState();
}

class _OrganizerHomeScreenState extends ConsumerState<OrganizerHomeScreen>
    with AutomaticKeepAliveClientMixin {
  final ScrollController _scrollController = ScrollController();

  @override
  bool get wantKeepAlive => true;

  bool _hasLoaded = false;
  
  /// Navigate to organizer event details screen
  void _navigateToEventDetails(BuildContext context, String eventId) {
    Navigator.push(
      context,
      MaterialPageRoute(
        builder: (context) => OrganizerEventDetailsScreen(eventId: eventId),
      ),
    );
  }

  @override
  void initState() {
    super.initState();

    // Set status bar style
    SystemChrome.setSystemUIOverlayStyle(
      const SystemUiOverlayStyle(
        statusBarColor: Colors.transparent,
        statusBarIconBrightness: Brightness.light,
      ),
    );
  }

  @override
  void dispose() {
    _scrollController.dispose();
    super.dispose();
  }

  Future<void> _loadData() async {
    if (_hasLoaded) return;

    final organizersNotifier = ref.read(organizersProvider.notifier);
    final notificationsNotifier = ref.read(notificationsProvider.notifier);
    
    // Load notifications to get unread count
    notificationsNotifier.loadNotifications();
    
    await organizersNotifier.loadMyEvents();

    _hasLoaded = true;
  }

  String _formatNumber(int number) {
    if (number >= 1000000) {
      return '${(number / 1000000).toStringAsFixed(1)}M';
    } else if (number >= 1000) {
      return '${(number / 1000).toStringAsFixed(1)}K';
    }
    return number.toString();
  }

  @override
  Widget build(BuildContext context) {
    super.build(context); // Required for AutomaticKeepAliveClientMixin

    // Load data on first build
    Future.microtask(() => _loadData());

    // Get user name from auth state
    final authState = ref.watch(authProvider);
    final userName = authState.user?['name']?.split(' ').first ?? 'Organizer';

    // Watch organizers provider for my events
    final organizersState = ref.watch(organizersProvider);

    // Get my events
    final myEvents = organizersState.myEvents
        .map((e) => EventMapper.mapToUpcomingEvent(e))
        .toList();

    // Calculate dashboard stats
    final totalEvents = myEvents.length;
    
    // TODO: Get actual stats from backend API
    final totalTicketsSold = 0; // Placeholder

    return Scaffold(
      backgroundColor: const Color(0xFFF9F9FC),
      body: Column(
        children: [
          // Top Header
          Container(
            padding: EdgeInsets.only(
              top: MediaQuery.of(context).padding.top,
              left: 24,
              right: 24,
              bottom: 20,
            ),
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
                colors: [
                  AppTheme.primaryColor,
                  AppTheme.primaryColor.withOpacity(0.8),
                ],
              ),
              borderRadius: const BorderRadius.only(
                bottomLeft: Radius.circular(24),
                bottomRight: Radius.circular(24),
              ),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const SizedBox(height: 8),
                // Greeting and Notification
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'Hello, $userName 👋',
                          style: AppTheme.heading2.copyWith(
                            color: Colors.white,
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                        const SizedBox(height: 4),
                        Text(
                          'Manage your events',
                          style: AppTheme.bodyMedium.copyWith(
                            color: Colors.white.withOpacity(0.9),
                          ),
                        ),
                      ],
                    ),
                    Stack(
                      clipBehavior: Clip.none,
                      children: [
                        IconButton(
                          icon: const Icon(Icons.notifications_outlined, color: Colors.white),
                          onPressed: () {
                            Navigator.push(
                              context,
                              MaterialPageRoute(
                                builder: (context) => const NotificationsScreen(),
                              ),
                            );
                          },
                        ),
                        // Notification Counter Badge
                        Builder(
                          builder: (context) {
                            final notificationsState = ref.watch(notificationsProvider);
                            final unreadCount = notificationsState.unreadCount;
                            
                            if (unreadCount > 0) {
                              return Positioned(
                                right: 6,
                                top: 6,
                                child: Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                                  decoration: BoxDecoration(
                                    color: AppTheme.errorColor,
                                    borderRadius: BorderRadius.circular(10),
                                    border: Border.all(
                                      color: AppTheme.primaryColor,
                                      width: 2,
                                    ),
                                  ),
                                  constraints: const BoxConstraints(
                                    minWidth: 18,
                                    minHeight: 18,
                                  ),
                                  child: Text(
                                    unreadCount > 99 ? '99+' : '$unreadCount',
                                    style: AppTheme.bodySmall.copyWith(
                                      color: Colors.white,
                                      fontWeight: FontWeight.bold,
                                      fontSize: 10,
                                    ),
                                    textAlign: TextAlign.center,
                                  ),
                                ),
                              );
                            }
                            return const SizedBox.shrink();
                          },
                        ),
                      ],
                    ),
                  ],
                ),
                const SizedBox(height: 24),
                // Stats Cards
                Row(
                  children: [
                    Expanded(
                      child: _buildStatCard(
                        icon: Icons.event,
                        label: 'Total Events',
                        value: totalEvents.toString(),
                        color: Colors.white.withOpacity(0.2),
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: _buildStatCard(
                        icon: Icons.confirmation_number,
                        label: 'Tickets Sold',
                        value: _formatNumber(totalTicketsSold),
                        color: Colors.white.withOpacity(0.2),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
          // Content
          Expanded(
            child: organizersState.isLoading && myEvents.isEmpty
                ? _buildLoadingIndicator()
                : organizersState.error != null
                    ? _buildErrorWidget(organizersState.error!)
                    : RefreshIndicator(
                        onRefresh: () async {
                          await ref.read(organizersProvider.notifier).refresh();
                        },
                        child: SingleChildScrollView(
                          controller: _scrollController,
                          padding: const EdgeInsets.all(24),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              // Action Cards
                              Row(
                                children: [
                                  Expanded(
                                    child: _buildActionCard(
                                      icon: Icons.add_circle_outline,
                                      title: 'Create Event',
                                      subtitle: 'Start a new event',
                                      color: AppTheme.primaryColor,
                                      onTap: () {
                                        Navigator.push(
                                          context,
                                          MaterialPageRoute(
                                            builder: (context) => const CreateEventWizardScreen(),
                                          ),
                                        ).then((_) {
                                          // Refresh events after returning
                                          ref.read(organizersProvider.notifier).loadMyEvents();
                                        });
                                      },
                                    ),
                                  ),
                                  const SizedBox(width: 16),
                                  Expanded(
                                    child: _buildActionCard(
                                      icon: Icons.analytics_outlined,
                                      title: 'Analytics',
                                      subtitle: 'View insights',
                                      color: Colors.blue,
                                      onTap: () {
                                        Navigator.push(
                                          context,
                                          MaterialPageRoute(
                                            builder: (context) => const OrganizerAnalyticsScreen(),
                                          ),
                                        );
                                      },
                                    ),
                                  ),
                                ],
                              ),
                              const SizedBox(height: 16),
                              // Quick Actions Row 2
                              Row(
                                children: [
                                  Expanded(
                                    child: _buildActionCard(
                                      icon: Icons.account_balance_wallet,
                                      title: 'Earnings',
                                      subtitle: 'View earnings',
                                      color: Colors.green,
                                      onTap: () {
                                        Navigator.push(
                                          context,
                                          MaterialPageRoute(
                                            builder: (context) => const OrganizerWalletScreen(),
                                          ),
                                        );
                                      },
                                    ),
                                  ),
                                  const SizedBox(width: 16),
                                  Expanded(
                                    child: _buildActionCard(
                                      icon: Icons.receipt_long,
                                      title: 'Pay Bills',
                                      subtitle: 'Settle payments',
                                      color: Colors.orange,
                                      onTap: () {
                                        Navigator.push(
                                          context,
                                          MaterialPageRoute(
                                            builder: (context) => const OrganizerBillsScreen(),
                                          ),
                                        );
                                      },
                                    ),
                                  ),
                                ],
                              ),
                              const SizedBox(height: 32),
                              // My Events Section
                              Text(
                                'My Events',
                                style: AppTheme.heading2.copyWith(
                                  fontWeight: FontWeight.bold,
                                ),
                              ),
                              const SizedBox(height: 16),
                              myEvents.isEmpty
                                  ? _buildEmptyEventsState()
                                  : ListView.builder(
                                      shrinkWrap: true,
                                      physics: const NeverScrollableScrollPhysics(),
                                      itemCount: myEvents.length > 3 ? 3 : myEvents.length,
                                      itemBuilder: (context, index) {
                                        final event = myEvents[index];
                                        final eventId = event['id'] as String;
                                        final startDate = event['startDate'] as DateTime;
                                        
                                        return Padding(
                                          padding: EdgeInsets.only(
                                            bottom: index < (myEvents.length > 3 ? 3 : myEvents.length) - 1 ? 16 : 0,
                                          ),
                                          child: UpcomingEventCard(
                                            id: eventId,
                                            title: event['title'] as String,
                                            coverImageUrl: event['coverImageUrl'] as String,
                                            startDate: startDate,
                                            venue: event['venue'] as String,
                                            city: event['city'] as String,
                                            attendeeCount:
                                                (event['attendeeCount'] as int?) ?? 0,
                                            attendeeAvatars:
                                                event['attendeeAvatars'] as List<String>?,
                                            isBookmarked: false,
                                            onTap: () => _navigateToEventDetails(context, eventId),
                                          ),
                                        );
                                      },
                                    ),
                              if (myEvents.length > 3) ...[
                                const SizedBox(height: 16),
                                TextButton(
                                  onPressed: () {
                                    // Navigate to My Events screen
                                    // This will be handled by the bottom nav
                                  },
                                  child: Text(
                                    'View All Events',
                                    style: AppTheme.bodyMedium.copyWith(
                                      color: AppTheme.primaryColor,
                                      fontWeight: FontWeight.w600,
                                    ),
                                  ),
                                ),
                              ],
                            ],
                          ),
                        ),
                      ),
          ),
        ],
      ),
    );
  }

  Widget _buildStatCard({
    required IconData icon,
    required String label,
    required String value,
    required Color color,
  }) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: color,
        borderRadius: BorderRadius.circular(16),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, color: Colors.white, size: 24),
          const SizedBox(height: 12),
          Text(
            value,
            style: AppTheme.heading2.copyWith(
              color: Colors.white,
              fontWeight: FontWeight.bold,
            ),
          ),
          const SizedBox(height: 4),
          Text(
            label,
            style: AppTheme.bodySmall.copyWith(
              color: Colors.white.withOpacity(0.9),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildActionCard({
    required IconData icon,
    required String title,
    required String subtitle,
    required Color color,
    required VoidCallback onTap,
  }) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(16),
      child: Container(
        padding: const EdgeInsets.all(20),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(16),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withOpacity(0.05),
              blurRadius: 10,
              offset: const Offset(0, 2),
            ),
          ],
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: color.withOpacity(0.1),
                borderRadius: BorderRadius.circular(12),
              ),
              child: Icon(
                icon,
                color: color,
                size: 28,
              ),
            ),
            const SizedBox(height: 16),
            Text(
              title,
              style: AppTheme.heading3.copyWith(
                fontSize: 16,
                fontWeight: FontWeight.bold,
                color: AppTheme.textPrimary,
              ),
            ),
            const SizedBox(height: 4),
            Text(
              subtitle,
              style: AppTheme.bodySmall.copyWith(
                color: AppTheme.textSecondary,
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildEmptyEventsState() {
    return Container(
      padding: const EdgeInsets.all(32),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
      ),
      child: Column(
        children: [
          Icon(
            Icons.event_busy,
            size: 64,
            color: AppTheme.textSecondary.withOpacity(0.5),
          ),
          const SizedBox(height: 16),
          Text(
            'No events yet',
            style: AppTheme.heading3.copyWith(
              color: AppTheme.textSecondary,
            ),
          ),
          const SizedBox(height: 8),
          Text(
            'Create your first event to get started',
            style: AppTheme.bodyMedium.copyWith(
              color: AppTheme.textSecondary.withOpacity(0.7),
            ),
            textAlign: TextAlign.center,
          ),
          const SizedBox(height: 24),
          ElevatedButton.icon(
            onPressed: () {
              Navigator.push(
                context,
                MaterialPageRoute(
                  builder: (context) => const CreateEventWizardScreen(),
                ),
              ).then((_) {
                ref.read(organizersProvider.notifier).loadMyEvents();
              });
            },
            icon: const Icon(Icons.add),
            label: const Text('Create Event'),
            style: ElevatedButton.styleFrom(
              backgroundColor: AppTheme.primaryColor,
              foregroundColor: Colors.white,
              padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 12),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildLoadingIndicator() {
    return const Center(
      child: Padding(
        padding: EdgeInsets.all(24.0),
        child: CircularProgressIndicator(),
      ),
    );
  }

  Widget _buildErrorWidget(String error) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(24.0),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(
              Icons.error_outline,
              size: 48,
              color: AppTheme.errorColor,
            ),
            const SizedBox(height: 16),
            Text(
              'Failed to load events',
              style: AppTheme.heading3.copyWith(
                color: AppTheme.textPrimary,
              ),
            ),
            const SizedBox(height: 8),
            Text(
              error,
              style: AppTheme.bodyMedium.copyWith(
                color: AppTheme.textSecondary,
              ),
              textAlign: TextAlign.center,
            ),
          ],
        ),
      ),
    );
  }
}

