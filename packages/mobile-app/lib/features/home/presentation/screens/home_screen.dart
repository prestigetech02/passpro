import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile_app/core/theme/app_theme.dart';
import 'package:mobile_app/core/providers/auth_provider.dart';
import 'package:mobile_app/core/providers/events_provider.dart';
import 'package:mobile_app/core/providers/categories_provider.dart';
import 'package:mobile_app/core/providers/organizers_provider.dart';
import 'package:mobile_app/core/utils/event_mapper.dart';
import 'package:mobile_app/shared/widgets/filter_bottom_sheet.dart';
import 'package:mobile_app/shared/widgets/category_card.dart';
import 'package:mobile_app/features/events/presentation/widgets/upcoming_event_card.dart';
import 'package:mobile_app/features/events/presentation/widgets/popular_event_card.dart';
import 'package:mobile_app/features/events/presentation/screens/event_details_screen.dart';
import 'package:mobile_app/features/organizers/presentation/widgets/organizer_card.dart';
import 'package:mobile_app/features/organizers/presentation/screens/organizer_profile_screen.dart';
import 'package:mobile_app/features/organizers/presentation/screens/top_organizers_screen.dart';
import 'package:mobile_app/features/search/presentation/screens/search_screen.dart';
import 'package:mobile_app/features/categories/presentation/screens/category_events_screen.dart';
import 'package:mobile_app/features/categories/presentation/screens/all_categories_screen.dart';
import 'package:mobile_app/features/events/presentation/screens/upcoming_events_screen.dart';
import 'package:mobile_app/features/events/presentation/screens/popular_events_screen.dart';
import 'package:mobile_app/features/events/presentation/screens/featured_events_screen.dart';
import 'package:mobile_app/features/notifications/presentation/screens/notifications_screen.dart';
import 'package:mobile_app/core/providers/notifications_provider.dart';
import 'package:mobile_app/core/services/bookmark_service.dart';
import 'package:mobile_app/core/services/event_service.dart';
import 'package:mobile_app/core/services/settings_service.dart';
import 'package:mobile_app/shared/widgets/minimal_toast.dart';
import 'package:mobile_app/shared/widgets/banner_carousel_widget.dart';
import 'package:mobile_app/features/wallet/presentation/screens/wallet_screen.dart';
import 'package:mobile_app/features/airtime_data/presentation/screens/airtime_data_screen.dart';
import 'package:mobile_app/features/tickets/presentation/screens/my_tickets_screen.dart';

class HomeScreen extends ConsumerStatefulWidget {
  const HomeScreen({super.key});

  @override
  ConsumerState<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends ConsumerState<HomeScreen> with AutomaticKeepAliveClientMixin {
  final ScrollController _scrollController = ScrollController();
  final BookmarkService _bookmarkService = BookmarkService();
  final EventService _eventService = EventService();
  final SettingsService _settingsService = SettingsService();
  
  // Local state map to track bookmark status per event ID
  final Map<String, bool> _bookmarkStates = {};
  
  // Banner state (for middle banner carousel)
  List<Map<String, String>> _banners = [];
  bool _isLoadingBanner = true;
  
  /// Navigate to event details screen with full event data
  Future<void> _navigateToEventDetails(BuildContext context, String eventId) async {
    try {
      // Show loading indicator
      showDialog(
        context: context,
        barrierDismissible: false,
        builder: (context) => const Center(child: CircularProgressIndicator()),
      );
      
      // Fetch full event details
      final eventData = await _eventService.getEventById(eventId);
      
      if (!context.mounted) return;
      Navigator.pop(context); // Close loading
      
      // Parse dates
      final startDate = EventMapper.parseDateTime(eventData['start_date']);
      final endDate = EventMapper.parseDateTime(eventData['end_date']);
      
      // Navigate to event details
      Navigator.push(
        context,
        MaterialPageRoute(
          builder: (context) => EventDetailsScreen(
            eventId: eventData['id'] as String,
            title: eventData['title'] as String,
            coverImageUrl: eventData['cover_image_url'] as String? ?? '',
            startDate: startDate,
            endDate: endDate,
            venue: eventData['venue'] as String? ?? '',
            address: eventData['location_address'] as String? ?? '',
            city: eventData['location_city'] as String? ?? '',
            state: eventData['location_state'] as String? ?? '',
            country: eventData['location_country'] as String? ?? '',
            latitude: eventData['location_latitude'] as double?,
            longitude: eventData['location_longitude'] as double?,
            organizerId: eventData['organizer_id'] as String? ?? '',
            organizerName: eventData['organizer_name'] as String? ?? 'Event Organizer',
            organizerAvatarUrl: eventData['organizer_avatar'] as String?,
            categoryName: eventData['category_name'] as String? ?? '',
            description: eventData['description'] as String? ?? '',
            attendeeCount: eventData['attendee_count'] as int? ?? 0,
            attendeeAvatars: (eventData['attendee_avatars'] as List<dynamic>?)
                ?.map((e) => e.toString())
                .toList(),
            isBookmarked: eventData['is_bookmarked'] as bool? ?? false,
          ),
        ),
      );
    } catch (e) {
      if (!context.mounted) return;
      Navigator.pop(context); // Close loading if still open
      
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text('Failed to load event details: ${e.toString()}'),
          backgroundColor: AppTheme.errorColor,
        ),
      );
    }
  }
  
  @override
  bool get wantKeepAlive => true; // Preserve state when switching tabs

  bool _hasLoaded = false;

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
    
    // Load data once on init
    WidgetsBinding.instance.addPostFrameCallback((_) {
      _loadData();
    });
  }

  @override
  void dispose() {
    _scrollController.dispose();
    super.dispose();
  }

  Future<void> _loadData() async {
    if (_hasLoaded) return;
    
    final eventsNotifier = ref.read(eventsProvider.notifier);
    final categoriesNotifier = ref.read(categoriesProvider.notifier);
    final organizersNotifier = ref.read(organizersProvider.notifier);
    final notificationsNotifier = ref.read(notificationsProvider.notifier);
    
    // Load notifications to get unread count
    notificationsNotifier.loadNotifications();

    // Load banners in parallel with other data
    _loadBanner();

    await Future.wait([
      eventsNotifier.loadHomeScreenEvents(),
      categoriesNotifier.loadCategories(),
      organizersNotifier.loadTopOrganizers(),
    ]);
    
    _hasLoaded = true;
  }

  Future<void> _loadBanner() async {
    try {
      setState(() {
        _isLoadingBanner = true;
      });
      
      final banners = await _settingsService.getBanners();
      
      if (mounted) {
        setState(() {
          _banners = banners;
          _isLoadingBanner = false;
        });
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _isLoadingBanner = false;
        });
      }
    }
  }

  Widget _buildQuickActionButton({
    required BuildContext context,
    required IconData icon,
    required String label,
    required Color color,
    required VoidCallback onTap,
  }) {
    return Expanded(
      child: Container(
        margin: const EdgeInsets.symmetric(horizontal: 4),
        child: Material(
          color: Colors.transparent,
          child: InkWell(
            onTap: onTap,
            borderRadius: BorderRadius.circular(16),
            child: Container(
              padding: const EdgeInsets.symmetric(vertical: 16, horizontal: 12),
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(16),
              ),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Container(
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: color.withOpacity(0.1),
                      shape: BoxShape.circle,
                    ),
                    child: Icon(
                      icon,
                      color: color,
                      size: 24,
                    ),
                  ),
                  const SizedBox(height: 8),
                  Text(
                    label,
                    style: AppTheme.bodySmall.copyWith(
                      fontWeight: FontWeight.w600,
                      color: AppTheme.textPrimary,
                    ),
                    textAlign: TextAlign.center,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }

  void _showFilterBottomSheet(BuildContext context) {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (context) => Padding(
        padding: EdgeInsets.only(
          bottom: MediaQuery.of(context).viewInsets.bottom,
        ),
        child: const FilterBottomSheet(),
      ),
    );
  }

  Widget _buildPlaceholderCard() {
    return Container(
      width: 160,
      height: 200,
      margin: const EdgeInsets.only(right: 16),
      decoration: BoxDecoration(
        color: AppTheme.surfaceColor,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(
          color: AppTheme.borderColor,
          width: 1,
          style: BorderStyle.solid,
        ),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withOpacity(0.05),
            blurRadius: 8,
            offset: const Offset(0, 2),
          ),
        ],
      ),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(12),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(
              Icons.add_photo_alternate_outlined,
              size: 48,
              color: AppTheme.textSecondary.withOpacity(0.5),
            ),
            const SizedBox(height: 12),
            Text(
              'Add Event',
              style: AppTheme.bodyMedium.copyWith(
                color: AppTheme.textSecondary.withOpacity(0.7),
                fontWeight: FontWeight.w500,
              ),
            ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    super.build(context); // Required for AutomaticKeepAliveClientMixin
    
    // Don't load data here - it's already loaded in initState()
    // This prevents repeated API calls on every rebuild
    
    // Get user name from auth state
    final authState = ref.watch(authProvider);
    final userName = authState.user?['name']?.split(' ').first ?? 'User';
    
    // Watch providers
    final eventsState = ref.watch(eventsProvider);
    final categoriesState = ref.watch(categoriesProvider);
    final organizersState = ref.watch(organizersProvider);
    final notificationsState = ref.watch(notificationsProvider);
    final unreadCount = notificationsState.unreadCount;
    
    // Map backend data to UI format
    final upcomingEvents = eventsState.upcomingEvents
        .map((e) => EventMapper.mapToUpcomingEvent(e))
        .toList();
    
    final popularEvents = eventsState.popularEvents
        .map((e) => EventMapper.mapToPopularEvent(e))
        .toList();
    
    final featuredEvents = eventsState.featuredEvents
        .map((e) => EventMapper.mapToPopularEvent(e))
        .toList();
    
    final topOrganizers = organizersState.topOrganizers
        .map((o) => EventMapper.mapToOrganizer(o))
        .toList();
    
    // Map categories from backend (fallback to hardcoded if empty)
    final backendCategories = categoriesState.categories;
    final List<Map<String, dynamic>> categories = backendCategories.isNotEmpty
        ? backendCategories.map<Map<String, dynamic>>((cat) {
            return <String, dynamic>{
              'id': cat['id'] as String,
              'label': cat['name'] as String? ?? '',
              'imageUrl': cat['image_url'] as String?,
            };
          }).toList()
        : <Map<String, dynamic>>[
            <String, dynamic>{
              'id': 'fallback-sports',
              'label': 'Sports',
              'imageUrl': null,
              'icon': Icons.sports_basketball,
              'color': AppTheme.accentColor,
            },
            <String, dynamic>{
              'id': 'fallback-music',
              'label': 'Music',
              'imageUrl': null,
              'icon': Icons.music_note,
              'color': AppTheme.primaryColor,
            },
            <String, dynamic>{
              'id': 'fallback-food',
              'label': 'Food',
              'imageUrl': null,
              'icon': Icons.restaurant,
              'color': AppTheme.successColor,
            },
            <String, dynamic>{
              'id': 'fallback-tech',
              'label': 'Tech',
              'imageUrl': null,
              'icon': Icons.computer,
              'color': Colors.blue,
            },
          ];

    return Scaffold(
      backgroundColor: const Color(0xFff9f9fc),
      body: Column(
        children: [
          // Top Orange Header
          Container(
            padding: EdgeInsets.only(
              top: MediaQuery.of(context).padding.top,
              left: 24,
              right: 24,
              bottom: 20,
            ),
            decoration: BoxDecoration(
              color: AppTheme.primaryColor, // Main orange background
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
                    Text(
                      'Hi $userName 👋',
                      style: AppTheme.heading2.copyWith(
                        color: Colors.white, // White text on orange background
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                    Stack(
                      clipBehavior: Clip.none,
                      children: [
                        IconButton(
                          icon: const Icon(
                            Icons.notifications_outlined,
                            color: Colors.white, // White icon on orange background
                            size: 28,
                          ),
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
                        if (unreadCount > 0)
                          Positioned(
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
                          ),
                      ],
                    ),
                  ],
                ),
                const SizedBox(height: 16),
                // Search Bar with Filter Component
                Row(
                  children: [
                    Expanded(
                      child: GestureDetector(
                        onTap: () {
                          // Navigate to search screen
                          Navigator.push(
                            context,
                            MaterialPageRoute(
                              builder: (context) => const SearchScreen(),
                            ),
                          );
                        },
                        child: Container(
                          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                          decoration: BoxDecoration(
                            color: AppTheme.surfaceColor,
                            borderRadius: BorderRadius.circular(30),
                          ),
                          child: Row(
                            children: [
                              Icon(
                                Icons.search,
                                color: AppTheme.textPrimary.withOpacity(0.5),
                                size: 20,
                              ),
                              const SizedBox(width: 12),
                              Expanded(
                                child: Text(
                                  'Search event',
                                  style: AppTheme.bodyMedium.copyWith(
                                    color: AppTheme.textPrimary.withOpacity(0.5),
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(width: 12),
                    Material(
                      color: Colors.transparent,
                      child: InkWell(
                        onTap: () => _showFilterBottomSheet(context),
                        borderRadius: BorderRadius.circular(24),
                        splashColor: Colors.white.withOpacity(0.3),
                        highlightColor: Colors.white.withOpacity(0.2),
                        child: Container(
                          width: 48,
                          height: 48,
                          decoration: BoxDecoration(
                            color: Colors.white,
                            shape: BoxShape.circle,
                            boxShadow: [
                              BoxShadow(
                                color: Colors.black.withOpacity(0.1),
                                blurRadius: 8,
                                offset: const Offset(0, 2),
                              ),
                            ],
                          ),
                          child: Icon(
                            Icons.tune,
                            color: AppTheme.primaryColor,
                            size: 24,
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
          // Content Area
          Expanded(
            child: RefreshIndicator(
              onRefresh: () async {
                _hasLoaded = false; // Allow refresh to reload data
                await Future.wait([
                  ref.read(eventsProvider.notifier).refresh(),
                  ref.read(categoriesProvider.notifier).refresh(),
                  ref.read(organizersProvider.notifier).refresh(),
                  _loadBanner(), // Refresh banner on pull-to-refresh
                ]);
                _hasLoaded = true;
              },
              child: SingleChildScrollView(
                controller: _scrollController,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const SizedBox(height: 24),
                    // Quick Actions Section
                    Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 24),
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          _buildQuickActionButton(
                            context: context,
                            icon: Icons.confirmation_number,
                            label: 'My tickets',
                            color: AppTheme.primaryColor,
                            onTap: () {
                              Navigator.push(
                                context,
                                MaterialPageRoute(
                                  builder: (context) => const MyTicketsScreen(),
                                ),
                              );
                            },
                          ),
                          _buildQuickActionButton(
                            context: context,
                            icon: Icons.receipt_long,
                            label: 'Pay Bills',
                            color: const Color(0xFF3D7CFF),
                            onTap: () {
                              Navigator.push(
                                context,
                                MaterialPageRoute(
                                  builder: (context) => const AirtimeDataScreen(),
                                ),
                              );
                            },
                          ),
                          _buildQuickActionButton(
                            context: context,
                            icon: Icons.account_balance_wallet,
                            label: 'Wallet',
                            color: const Color(0xFF10B981),
                            onTap: () {
                              Navigator.push(
                                context,
                                MaterialPageRoute(
                                  builder: (context) => const WalletScreen(),
                                ),
                              );
                            },
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 8),
                    // Categories Section with Carousel
                    Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        // Section Header with "See All" link
                        Padding(
                          padding: const EdgeInsets.symmetric(horizontal: 24),
                          child: Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              Text(
                                'Categories',
                                style: AppTheme.heading3.copyWith(
                                  fontWeight: FontWeight.bold,
                                ),
                              ),
                              TextButton(
                                onPressed: () {
                                  Navigator.push(
                                    context,
                                    MaterialPageRoute(
                                      builder: (context) => const AllCategoriesScreen(),
                                    ),
                                  );
                                },
                                child: Text(
                                  'See All',
                                  style: AppTheme.bodyMedium.copyWith(
                                    color: AppTheme.primaryColor,
                                    fontWeight: FontWeight.w600,
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(height: 16),
                        // Category Cards Carousel (4 visible, 8 total)
                        SizedBox(
                          height: 100,
                          child: ListView.builder(
                            scrollDirection: Axis.horizontal,
                            padding: const EdgeInsets.symmetric(horizontal: 24),
                            itemCount: categories.length > 8 ? 8 : categories.length,
                            itemBuilder: (context, index) {
                              final category = categories[index];
                              return Container(
                                margin: EdgeInsets.only(
                                  right: index < (categories.length > 8 ? 8 : categories.length) - 1 ? 8 : 0,
                                ),
                                child: CategoryCard(
                                  id: category['id'] as String,
                                  name: category['label'] as String,
                                  imageUrl: category['imageUrl'] as String?,
                                  onTap: () {
                                    // Navigate to category events screen
                                    final categoryId = category['id'] as String?;
                                    if (categoryId != null && !categoryId.startsWith('fallback-')) {
                                      Navigator.push(
                                        context,
                                        MaterialPageRoute(
                                          builder: (context) => CategoryEventsScreen(
                                            categoryId: categoryId,
                                            categoryName: category['label'] as String,
                                            categoryImageUrl: category['imageUrl'] as String?,
                                            categoryIcon: Icons.event, // Fallback icon
                                            categoryColor: AppTheme.primaryColor, // Fallback color
                                          ),
                                        ),
                                      );
                                    }
                                  },
                                ),
                              );
                            },
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 8),
                    // Featured Events Section
                    Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 24),
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text(
                            'Featured Events',
                            style: AppTheme.heading3.copyWith(
                              color: AppTheme.textPrimary,
                              fontSize: 18,
                            ),
                          ),
                          TextButton(
                            onPressed: () {
                              Navigator.push(
                                context,
                                MaterialPageRoute(
                                  builder: (context) => const FeaturedEventsScreen(),
                                ),
                              );
                            },
                            child: Text(
                              'See all',
                              style: AppTheme.bodyMedium.copyWith(
                                color: AppTheme.primaryColor,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 8),
                    // Featured Events List - Two Rows with Carousels
                    Column(
                      children: [
                        // First Row Carousel (always 5 cards)
                        SizedBox(
                          height: 200,
                          child: ListView.builder(
                            scrollDirection: Axis.horizontal,
                            padding: const EdgeInsets.symmetric(horizontal: 24),
                            itemCount: 5,
                            itemBuilder: (context, index) {
                              if (index < featuredEvents.length) {
                                final event = featuredEvents[index];
                                return PopularEventCard(
                                  id: event['id'] as String,
                                  title: event['title'] as String,
                                  coverImageUrl: event['coverImageUrl'] as String,
                                  location: event['location'] as String?,
                                  isFeatured: true,
                                  onTap: () => _navigateToEventDetails(context, event['id'] as String),
                                );
                              } else {
                                return _buildPlaceholderCard();
                              }
                            },
                          ),
                        ),
                        const SizedBox(height: 16),
                        // Second Row Carousel (always 5 cards)
                        SizedBox(
                          height: 200,
                          child: ListView.builder(
                            scrollDirection: Axis.horizontal,
                            padding: const EdgeInsets.symmetric(horizontal: 24),
                            itemCount: 5,
                            itemBuilder: (context, index) {
                              final actualIndex = index + 5;
                              if (actualIndex < featuredEvents.length) {
                                final event = featuredEvents[actualIndex];
                                return PopularEventCard(
                                  id: event['id'] as String,
                                  title: event['title'] as String,
                                  coverImageUrl: event['coverImageUrl'] as String,
                                  location: event['location'] as String?,
                                  isFeatured: true,
                                  onTap: () => _navigateToEventDetails(context, event['id'] as String),
                                );
                              } else {
                                return _buildPlaceholderCard();
                              }
                            },
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 32),
                    // Middle Banner Carousel (after Featured Events)
                    if (_banners.isNotEmpty && !_isLoadingBanner)
                      BannerCarouselWidget(
                        banners: _banners,
                      ),
                    if (_banners.isNotEmpty && !_isLoadingBanner)
                      const SizedBox(height: 32),
                    // Upcoming Events Section
                    Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 24),
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text(
                            'Upcoming Events',
                            style: AppTheme.heading3.copyWith(
                              color: AppTheme.textPrimary,
                              fontSize: 18,
                            ),
                          ),
                          TextButton(
                            onPressed: () {
                              Navigator.push(
                                context,
                                MaterialPageRoute(
                                  builder: (context) => const UpcomingEventsScreen(),
                                ),
                              );
                            },
                            child: Text(
                              'See all',
                              style: AppTheme.bodyMedium.copyWith(
                                color: AppTheme.primaryColor,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 16),
                    // Upcoming Events List
                    SizedBox(
                      height: 320,
                      child: eventsState.isLoading && upcomingEvents.isEmpty
                          ? _buildLoadingIndicator()
                          : eventsState.error != null && upcomingEvents.isEmpty
                              ? _buildErrorWidget(eventsState.error!)
                              : upcomingEvents.isEmpty
                                  ? Center(
                                      child: Padding(
                                        padding: const EdgeInsets.all(24.0),
                                        child: Text(
                                          'No upcoming events',
                                          style: AppTheme.bodyMedium.copyWith(
                                            color: AppTheme.textSecondary,
                                          ),
                                        ),
                                      ),
                                    )
                                  : ListView.builder(
                                      scrollDirection: Axis.horizontal,
                                      padding: const EdgeInsets.symmetric(horizontal: 24),
                                      itemCount: upcomingEvents.length,
                                      itemBuilder: (context, index) {
                                        final event = upcomingEvents[index];
                                        final eventId = event['id'] as String;
                                        // Use local state if available, otherwise use event's bookmark status
                                        final isBookmarked = _bookmarkStates.containsKey(eventId)
                                            ? _bookmarkStates[eventId]!
                                            : (event['isBookmarked'] as bool?) ?? false;
                                        
                                        return UpcomingEventCard(
                                          id: eventId,
                                          title: event['title'] as String,
                                          coverImageUrl: event['coverImageUrl'] as String,
                                          startDate: event['startDate'] as DateTime,
                                          venue: event['venue'] as String,
                                          city: event['city'] as String,
                                          attendeeCount: (event['attendeeCount'] as int?) ?? 0,
                                          attendeeAvatars: event['attendeeAvatars'] as List<String>?,
                                          isBookmarked: isBookmarked,
                                          onTap: () {
                                            final startDate = event['startDate'] as DateTime;
                                            final endDate = event['endDate'] as DateTime? ?? startDate.add(const Duration(hours: 4));
                                            // Use local bookmark state if available
                                            final bookmarkStatus = _bookmarkStates.containsKey(eventId)
                                                ? _bookmarkStates[eventId]!
                                                : (event['isBookmarked'] as bool?) ?? false;
                                            
                                            Navigator.push(
                                              context,
                                              MaterialPageRoute(
                                                builder: (context) => EventDetailsScreen(
                                                  eventId: eventId,
                                                  title: event['title'] as String,
                                                  coverImageUrl: event['coverImageUrl'] as String,
                                                  startDate: startDate,
                                                  endDate: endDate,
                                                  venue: event['venue'] as String,
                                                  address: (event['address'] as String?) ?? '',
                                                  city: event['city'] as String,
                                                  state: (event['state'] as String?) ?? '',
                                                  country: (event['country'] as String?) ?? '',
                                                  latitude: (event['latitude'] != null)
                                                      ? (event['latitude'] is num
                                                          ? (event['latitude'] as num).toDouble()
                                                          : double.tryParse(event['latitude'].toString()))
                                                      : null,
                                                  longitude: (event['longitude'] != null)
                                                      ? (event['longitude'] is num
                                                          ? (event['longitude'] as num).toDouble()
                                                          : double.tryParse(event['longitude'].toString()))
                                                      : null,
                                                  organizerId: (event['organizerId'] as String?) ?? '',
                                                  organizerName: (event['organizerName'] as String?) ?? 'Event Organizer',
                                                  organizerAvatarUrl: event['organizerAvatarUrl'] as String?,
                                                  categoryName: (event['categoryName'] as String?) ?? '',
                                                  description: (event['description'] as String?) ?? 'Join us for an amazing event experience!',
                                                  attendeeCount: (event['attendeeCount'] as int?) ?? 0,
                                                  attendeeAvatars: event['attendeeAvatars'] as List<String>?,
                                                  isBookmarked: bookmarkStatus,
                                                ),
                                              ),
                                            );
                                          },
                                          onBookmarkTap: () {
                                            final eventId = event['id'] as String;
                                            // Get current bookmark status from local state or event data
                                            final currentBookmarkStatus = _bookmarkStates.containsKey(eventId)
                                                ? _bookmarkStates[eventId]!
                                                : (event['isBookmarked'] as bool?) ?? false;
                                            final newBookmarkStatus = !currentBookmarkStatus;
                                            
                                            // Instantly update local state and UI
                                            setState(() {
                                              _bookmarkStates[eventId] = newBookmarkStatus;
                                            });
                                            
                                            // Show minimal toast with correct message
                                            MinimalToast.showSuccess(
                                              context,
                                              message: newBookmarkStatus 
                                                ? 'Added to favorites' 
                                                : 'Removed from favorites',
                                              duration: const Duration(seconds: 1),
                                            );
                                            
                                            // Toggle bookmark on backend (fire and forget)
                                            _bookmarkService.toggleBookmark(eventId).then((_) {
                                              // Success - no action needed
                                            }).catchError((e) {
                                              // Revert on error
                                              if (mounted) {
                                                setState(() {
                                                  _bookmarkStates[eventId] = currentBookmarkStatus;
                                                });
                                                MinimalToast.showError(
                                                  context,
                                                  message: 'Failed to update',
                                                  duration: const Duration(seconds: 2),
                                                );
                                              }
                                            });
                                          },
                                        );
                                      },
                                    ),
                    ),
                    const SizedBox(height: 32),
                    // Popular Events Section
                    Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 24),
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text(
                            'Popular Events',
                            style: AppTheme.heading3.copyWith(
                              color: AppTheme.textPrimary,
                              fontSize: 18,
                            ),
                          ),
                          TextButton(
                            onPressed: () {
                              Navigator.push(
                                context,
                                MaterialPageRoute(
                                  builder: (context) => const PopularEventsScreen(),
                                ),
                              );
                            },
                            child: Text(
                              'See all',
                              style: AppTheme.bodyMedium.copyWith(
                                color: AppTheme.primaryColor,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 16),
                    // Popular Events List - Two Rows with Carousels
                    Column(
                      children: [
                        // First Row Carousel (always 5 cards)
                        SizedBox(
                          height: 200,
                          child: ListView.builder(
                            scrollDirection: Axis.horizontal,
                            padding: const EdgeInsets.symmetric(horizontal: 24),
                            itemCount: 5,
                            itemBuilder: (context, index) {
                              if (index < popularEvents.length) {
                                final event = popularEvents[index];
                                return PopularEventCard(
                                  id: event['id'] as String,
                                  title: event['title'] as String,
                                  coverImageUrl: event['coverImageUrl'] as String,
                                  location: event['location'] as String?,
                                  onTap: () => _navigateToEventDetails(context, event['id'] as String),
                                );
                              } else {
                                return _buildPlaceholderCard();
                              }
                            },
                          ),
                        ),
                        const SizedBox(height: 16),
                        // Second Row Carousel (always 5 cards)
                        SizedBox(
                          height: 200,
                          child: ListView.builder(
                            scrollDirection: Axis.horizontal,
                            padding: const EdgeInsets.symmetric(horizontal: 24),
                            itemCount: 5,
                            itemBuilder: (context, index) {
                              final actualIndex = index + 5;
                              if (actualIndex < popularEvents.length) {
                                final event = popularEvents[actualIndex];
                                return PopularEventCard(
                                  id: event['id'] as String,
                                  title: event['title'] as String,
                                  coverImageUrl: event['coverImageUrl'] as String,
                                  location: event['location'] as String?,
                                  onTap: () => _navigateToEventDetails(context, event['id'] as String),
                                );
                              } else {
                                return _buildPlaceholderCard();
                              }
                            },
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 32),
                    // Top Organizers Section
                    Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 24),
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text(
                            'Top Organizers',
                            style: AppTheme.heading3.copyWith(
                              color: AppTheme.textPrimary,
                              fontSize: 18,
                            ),
                          ),
                          TextButton(
                            onPressed: () {
                              Navigator.push(
                                context,
                                MaterialPageRoute(
                                  builder: (context) => const TopOrganizersScreen(),
                                ),
                              );
                            },
                            child: Text(
                              'See all',
                              style: AppTheme.bodyMedium.copyWith(
                                color: AppTheme.primaryColor,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 16),
                    // Top Organizers Carousel
                    SizedBox(
                      height: 142,
                      child: organizersState.isLoading && topOrganizers.isEmpty
                          ? _buildLoadingIndicator()
                          : organizersState.error != null && topOrganizers.isEmpty
                              ? _buildErrorWidget(organizersState.error!)
                              : topOrganizers.isEmpty
                                  ? Center(
                                      child: Padding(
                                        padding: const EdgeInsets.all(24.0),
                                        child: Text(
                                          'No organizers found',
                                          style: AppTheme.bodyMedium.copyWith(
                                            color: AppTheme.textSecondary,
                                          ),
                                        ),
                                      ),
                                    )
                                  : ListView.builder(
                                      scrollDirection: Axis.horizontal,
                                      padding: const EdgeInsets.symmetric(horizontal: 24),
                                      itemCount: topOrganizers.length,
                                      itemBuilder: (context, index) {
                                        final organizer = topOrganizers[index];
                                        return OrganizerCard(
                                          id: organizer['id'] as String,
                                          name: organizer['name'] as String,
                                          avatarUrl: organizer['avatarUrl'] as String?,
                                          onTap: () {
                                            Navigator.push(
                                              context,
                                              MaterialPageRoute(
                                                builder: (context) => OrganizerProfileScreen(
                                                  organizerId: organizer['id'] as String,
                                                ),
                                              ),
                                            );
                                          },
                                        );
                                      },
                                    ),
                    ),
                    const SizedBox(height: 24),
                  ],
                ),
              ),
            ),
          ),
        ],
      ),
      // Bottom nav bar is now handled by MainNavigationScreen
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
              'Failed to load data',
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
