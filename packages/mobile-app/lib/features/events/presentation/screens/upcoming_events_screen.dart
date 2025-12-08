import 'package:flutter/material.dart';
import 'package:mobile_app/core/theme/app_theme.dart';
import 'package:mobile_app/core/services/event_service.dart';
import 'package:mobile_app/core/utils/event_mapper.dart';
import 'package:mobile_app/features/events/presentation/screens/event_details_screen.dart';
import 'package:mobile_app/features/events/presentation/widgets/upcoming_event_card.dart';
import 'package:mobile_app/shared/widgets/bottom_nav_bar.dart';

class UpcomingEventsScreen extends StatefulWidget {
  const UpcomingEventsScreen({super.key});

  @override
  State<UpcomingEventsScreen> createState() => _UpcomingEventsScreenState();
}

class _UpcomingEventsScreenState extends State<UpcomingEventsScreen> {
  final TextEditingController _searchController = TextEditingController();
  final ScrollController _scrollController = ScrollController();
  final EventService _eventService = EventService();
  List<Map<String, dynamic>> _allEvents = [];
  List<Map<String, dynamic>> _displayedEvents = [];
  String _searchQuery = '';
  bool _isLoading = false;
  bool _hasMore = true;
  int _currentPage = 1;
  final int _itemsPerPage = 10;
  
  /// Navigate to event details screen with full event data
  Future<void> _navigateToEventDetails(BuildContext context, String eventId) async {
    try {
      showDialog(
        context: context,
        barrierDismissible: false,
        builder: (context) => const Center(child: CircularProgressIndicator()),
      );
      
      final eventData = await _eventService.getEventById(eventId);
      
      if (!context.mounted) return;
      Navigator.pop(context);
      
      final startDate = EventMapper.parseDateTime(eventData['start_date']);
      final endDate = EventMapper.parseDateTime(eventData['end_date']);
      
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
      Navigator.pop(context);
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text('Failed to load event details: ${e.toString()}'),
          backgroundColor: AppTheme.errorColor,
        ),
      );
    }
  }

  @override
  void initState() {
    super.initState();
    _loadInitialEvents();
    _scrollController.addListener(_onScroll);
    _searchController.addListener(_onSearchChanged);
  }

  @override
  void dispose() {
    _searchController.dispose();
    _scrollController.dispose();
    super.dispose();
  }

  void _loadInitialEvents() {
    _allEvents = _getUpcomingEvents();
    _loadMoreEvents();
  }

  void _onSearchChanged() {
    setState(() {
      _searchQuery = _searchController.text.toLowerCase();
      _currentPage = 1;
      _displayedEvents = [];
      _hasMore = true;
    });
    _loadMoreEvents();
  }

  void _onScroll() {
    if (_scrollController.position.pixels >=
        _scrollController.position.maxScrollExtent * 0.8) {
      _loadMoreEvents();
    }
  }

  Future<void> _loadMoreEvents() async {
    if (_isLoading || !_hasMore) return;

    setState(() {
      _isLoading = true;
    });

    // Simulate API delay
    await Future.delayed(const Duration(milliseconds: 500));

    // Filter events based on search query
    List<Map<String, dynamic>> filteredEvents = _allEvents;
    if (_searchQuery.isNotEmpty) {
      filteredEvents = _allEvents
          .where((event) =>
              event['title'].toString().toLowerCase().contains(_searchQuery) ||
              event['venue'].toString().toLowerCase().contains(_searchQuery) ||
              event['city'].toString().toLowerCase().contains(_searchQuery))
          .toList();
    }

    // Calculate pagination
    final startIndex = (_currentPage - 1) * _itemsPerPage;
    final endIndex = startIndex + _itemsPerPage;
    final newEvents = filteredEvents.length > startIndex
        ? filteredEvents.sublist(
            startIndex,
            endIndex > filteredEvents.length ? filteredEvents.length : endIndex)
        : <Map<String, dynamic>>[];

    setState(() {
      _displayedEvents.addAll(newEvents);
      _currentPage++;
      _hasMore = newEvents.length == _itemsPerPage;
      _isLoading = false;
    });
  }

  List<Map<String, dynamic>> _getUpcomingEvents() {
    final now = DateTime.now();
    final imageUrls = [
      'https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?w=400',
      'https://images.unsplash.com/photo-1511578314322-379afb476865?w=400',
      'https://images.unsplash.com/photo-1478147427282-58a87a120781?w=400',
      'https://images.unsplash.com/photo-1505373877841-8d25f7d46678?w=400',
      'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=400',
      'https://images.unsplash.com/photo-1511795409834-ef04bbd61622?w=400',
      'https://images.unsplash.com/photo-1503454537195-1dcabb73ffb9?w=400',
      'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=400',
      'https://images.unsplash.com/photo-1470229722913-7c0e2dbbafd3?w=400',
      'https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=400',
      'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=400',
      'https://images.unsplash.com/photo-1506126613408-eca07ce68773?w=400',
      'https://images.unsplash.com/photo-1556910103-2c027eb9e8c1?w=400',
      'https://images.unsplash.com/photo-1571008887538-b36bb32f4571?w=400',
      'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400',
      'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=400',
      'https://images.unsplash.com/photo-1510812431401-41d2bd2722f3?w=400',
      'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=400',
      'https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=400',
      'https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?w=400',
    ];
    return List.generate(50, (index) {
      final date = now.add(Duration(days: index + 1));
      return {
        'id': 'upcoming_$index',
        'title': 'Upcoming Event ${index + 1}',
        'coverImageUrl': imageUrls[index % imageUrls.length],
        'startDate': date,
        'venue': 'Venue ${index + 1}',
        'city': 'City ${index % 5 + 1}',
        'attendeeCount': (index * 10) + 50,
      };
    });
  }

  @override
  Widget build(BuildContext context) {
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
        title: Text(
          'Upcoming Events',
          style: AppTheme.heading3.copyWith(
            color: AppTheme.textPrimary,
            fontWeight: FontWeight.bold,
          ),
        ),
        centerTitle: false,
        titleSpacing: 0,
      ),
      body: Column(
        children: [
          // Search Bar
          Padding(
            padding: const EdgeInsets.all(16),
            child: TextField(
              controller: _searchController,
              decoration: InputDecoration(
                hintText: 'Search upcoming events...',
                hintStyle: AppTheme.bodyMedium.copyWith(
                  color: AppTheme.textSecondary.withOpacity(0.5),
                ),
                prefixIcon: Icon(
                  Icons.search,
                  color: AppTheme.textSecondary.withOpacity(0.5),
                ),
                filled: true,
                fillColor: AppTheme.surfaceColor,
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(8),
                  borderSide: BorderSide.none,
                ),
                contentPadding: const EdgeInsets.symmetric(
                  horizontal: 16,
                  vertical: 12,
                ),
              ),
            ),
          ),
          // Events Grid
          Expanded(
            child: _displayedEvents.isEmpty && !_isLoading
                ? Center(
                    child: Text(
                      'No events found',
                      style: AppTheme.bodyLarge.copyWith(
                        color: AppTheme.textSecondary,
                      ),
                    ),
                  )
                : GridView.builder(
                    controller: _scrollController,
                    padding: const EdgeInsets.all(16),
                    gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                      crossAxisCount: 2,
                      crossAxisSpacing: 16,
                      mainAxisSpacing: 16,
                      childAspectRatio: 0.65,
                    ),
                    itemCount: _displayedEvents.length + (_isLoading ? 1 : 0),
                    itemBuilder: (context, index) {
                      if (index == _displayedEvents.length) {
                        return const Center(
                          child: CircularProgressIndicator(),
                        );
                      }
                      final event = _displayedEvents[index];
                      return UpcomingEventCard(
                        id: event['id'] as String,
                        title: event['title'] as String,
                        coverImageUrl: event['coverImageUrl'] as String,
                        startDate: event['startDate'] as DateTime,
                        venue: event['venue'] as String,
                        city: event['city'] as String,
                        attendeeCount: event['attendeeCount'] as int,
                        showDate: false,
                        showBookmark: false,
                        showAttendees: false,
                        onTap: () => _navigateToEventDetails(context, event['id'] as String),
                      );
                    },
                  ),
          ),
        ],
      ),
      bottomNavigationBar: AppBottomNavBar(
        currentIndex: NavItem.home,
        onTap: (item) {
          if (item == NavItem.home) {
            Navigator.of(context).popUntil((route) => route.isFirst);
          } else {
            // Handle other navigation items
            ScaffoldMessenger.of(context).showSnackBar(
              SnackBar(content: Text('${item.name} tapped')),
            );
          }
        },
      ),
    );
  }
}

