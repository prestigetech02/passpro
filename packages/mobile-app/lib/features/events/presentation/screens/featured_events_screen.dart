import 'package:flutter/material.dart';
import 'package:cached_network_image/cached_network_image.dart';
import 'package:mobile_app/core/theme/app_theme.dart';
import 'package:mobile_app/core/services/event_service.dart';
import 'package:mobile_app/core/utils/event_mapper.dart';
import 'package:mobile_app/features/events/presentation/screens/event_details_screen.dart';

class FeaturedEventsScreen extends StatefulWidget {
  const FeaturedEventsScreen({super.key});

  @override
  State<FeaturedEventsScreen> createState() => _FeaturedEventsScreenState();
}

class _FeaturedEventsScreenState extends State<FeaturedEventsScreen> {
  final TextEditingController _searchController = TextEditingController();
  final ScrollController _scrollController = ScrollController();
  final EventService _eventService = EventService();
  List<Map<String, dynamic>> _allEvents = [];
  List<Map<String, dynamic>> _displayedEvents = [];
  String _searchQuery = '';
  bool _isLoading = false;
  bool _isInitialLoading = true;
  bool _hasMore = true;
  String? _error;
  int _currentPage = 1;
  final int _itemsPerPage = 20;
  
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

  Future<void> _loadInitialEvents() async {
    setState(() {
      _isLoading = true;
      _isInitialLoading = true;
      _error = null;
      _currentPage = 1;
      _allEvents = [];
      _displayedEvents = [];
      _hasMore = true;
    });

    try {
      // Fetch featured events from backend
      final events = await _eventService.getFeaturedEvents(limit: 100);
      
      // Map events to UI format
      final mappedEvents = events.map((event) {
        final popularEvent = EventMapper.mapToPopularEvent(event);
        // Add isFeatured flag (all events on this screen are featured)
        return {
          ...popularEvent,
          'isFeatured': true,
        };
      }).toList();

      setState(() {
        _allEvents = mappedEvents;
        _isLoading = false;
        _isInitialLoading = false;
      });

      // Load first page
    _loadMoreEvents();
    } catch (e) {
      setState(() {
        _error = e.toString();
        _isLoading = false;
        _isInitialLoading = false;
        _allEvents = [];
        _displayedEvents = [];
      });
    }
  }

  void _onSearchChanged() {
    setState(() {
      _searchQuery = _searchController.text.toLowerCase();
      _currentPage = 1;
      _displayedEvents = [];
      _hasMore = _allEvents.isNotEmpty;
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
    if (_isLoading || !_hasMore || _isInitialLoading) return;

    setState(() {
      _isLoading = true;
    });

    // Filter events based on search query
    List<Map<String, dynamic>> filteredEvents = _allEvents;
    if (_searchQuery.isNotEmpty) {
      filteredEvents = _allEvents
          .where((event) =>
              event['title'].toString().toLowerCase().contains(_searchQuery) ||
              (event['location']?.toString().toLowerCase().contains(_searchQuery) ?? false))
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
      _hasMore = newEvents.length == _itemsPerPage && endIndex < filteredEvents.length;
      _isLoading = false;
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
          icon: const Icon(Icons.arrow_back, color: AppTheme.textPrimary),
          onPressed: () => Navigator.pop(context),
        ),
        title: Text(
          'Featured Events',
          style: AppTheme.heading3.copyWith(
            color: AppTheme.textPrimary,
            fontWeight: FontWeight.bold,
          ),
        ),
      ),
      body: _isInitialLoading
          ? const Center(child: CircularProgressIndicator())
          : _error != null
              ? Center(
                  child: Column(
                    mainAxisAlignment: MainAxisAlignment.center,
        children: [
                      Icon(
                        Icons.error_outline,
                        size: 64,
                        color: AppTheme.errorColor.withOpacity(0.5),
                      ),
                      const SizedBox(height: 16),
                      Text(
                        'Failed to load featured events',
                        style: AppTheme.bodyLarge.copyWith(
                          color: AppTheme.textSecondary,
                        ),
                      ),
                      const SizedBox(height: 8),
                      Text(
                        _error!,
                        style: AppTheme.bodyMedium.copyWith(
                          color: AppTheme.textSecondary.withOpacity(0.7),
                        ),
                        textAlign: TextAlign.center,
                      ),
                      const SizedBox(height: 16),
                      ElevatedButton(
                        onPressed: _loadInitialEvents,
                        style: ElevatedButton.styleFrom(
                          backgroundColor: AppTheme.primaryColor,
                          foregroundColor: Colors.white,
                        ),
                        child: const Text('Retry'),
                      ),
                    ],
                  ),
                )
              : _displayedEvents.isEmpty && !_isLoading
                ? Center(
                      child: Column(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          Icon(
                            Icons.star_outline,
                            size: 64,
                            color: AppTheme.textSecondary.withOpacity(0.5),
                          ),
                          const SizedBox(height: 16),
                          Text(
                            'No featured events found',
                      style: AppTheme.bodyLarge.copyWith(
                        color: AppTheme.textSecondary,
                      ),
                          ),
                        ],
                    ),
                  )
                  : RefreshIndicator(
                      onRefresh: _loadInitialEvents,
                      child: GridView.builder(
                    controller: _scrollController,
                        padding: const EdgeInsets.fromLTRB(24, 24, 24, 24),
                    gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                      crossAxisCount: 2,
                          crossAxisSpacing: 9, // Increased by 3px (was 6)
                      mainAxisSpacing: 16,
                          childAspectRatio: 0.8, // 4:5 aspect ratio
                    ),
                        itemCount: _displayedEvents.length + (_isLoading ? 2 : 0),
                    itemBuilder: (context, index) {
                          if (index >= _displayedEvents.length) {
                        return const Center(
                              child: Padding(
                                padding: EdgeInsets.all(16.0),
                          child: CircularProgressIndicator(),
                              ),
                        );
                      }
                      final event = _displayedEvents[index];
                          return _buildGridEventCard(event);
                        },
                      ),
                    ),
    );
  }

  // Build event card for grid view (matching explore screen style)
  Widget _buildGridEventCard(Map<String, dynamic> event) {
    return GestureDetector(
                        onTap: () => _navigateToEventDetails(context, event['id'] as String),
      child: Container(
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(12),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withOpacity(0.1),
              blurRadius: 8,
              offset: const Offset(0, 2),
            ),
          ],
        ),
        child: ClipRRect(
          borderRadius: BorderRadius.circular(12),
          child: Stack(
            fit: StackFit.expand,
            children: [
              // Event Image
              (event['coverImageUrl'] as String? ?? '').isNotEmpty
                  ? CachedNetworkImage(
                      imageUrl: (event['coverImageUrl'] as String? ?? '').trim(),
                      fit: BoxFit.cover,
                      placeholder: (context, url) => Container(
                        color: AppTheme.surfaceColor,
                        child: const Center(
                          child: CircularProgressIndicator(),
                        ),
                      ),
                      errorWidget: (context, url, error) => Container(
                        color: AppTheme.surfaceColor,
                        child: Icon(
                          Icons.event,
                          size: 48,
                          color: AppTheme.textSecondary,
                        ),
                      ),
                    )
                  : Container(
                      color: AppTheme.surfaceColor,
                      child: Icon(
                        Icons.event,
                        size: 48,
                        color: AppTheme.textSecondary,
                      ),
                    ),
              // Featured Badge (always shown on featured events screen)
              Positioned(
                top: 8,
                right: 8,
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                  decoration: BoxDecoration(
                    color: AppTheme.primaryColor,
                    borderRadius: BorderRadius.circular(12),
                    boxShadow: [
                      BoxShadow(
                        color: Colors.black.withOpacity(0.2),
                        blurRadius: 4,
                        offset: const Offset(0, 2),
                      ),
                    ],
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Icon(
                        Icons.star_rounded,
                        size: 12,
                        color: Colors.white,
                      ),
                      const SizedBox(width: 4),
                      Text(
                        'Featured',
                        style: AppTheme.bodySmall.copyWith(
                          color: Colors.white,
                          fontSize: 10,
                          fontWeight: FontWeight.w600,
                  ),
          ),
        ],
      ),
                ),
              ),
              // Gradient Overlay
              Container(
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    begin: Alignment.topCenter,
                    end: Alignment.bottomCenter,
                    colors: [
                      Colors.transparent,
                      Colors.black.withOpacity(0.7),
                    ],
                  ),
                ),
              ),
              // Content at Bottom
              Positioned(
                bottom: 0,
                left: 0,
                right: 0,
                child: Padding(
                  padding: const EdgeInsets.all(12),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      // Location (if provided)
                      if (event['location'] != null && (event['location'] as String).isNotEmpty) ...[
                        Row(
                          children: [
                            Icon(
                              Icons.location_on,
                              size: 12,
                              color: Colors.white,
                            ),
                            const SizedBox(width: 4),
                            Expanded(
                              child: Text(
                                event['location'] as String,
                                style: AppTheme.bodySmall.copyWith(
                                  color: Colors.white,
                                  fontSize: 11,
                                ),
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 6),
                      ],
                      // Title
                      Text(
                        event['title'] as String? ?? '',
                        style: AppTheme.bodyMedium.copyWith(
                          color: Colors.white,
                          fontWeight: FontWeight.w600,
                        ),
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                      ),
                    ],
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

