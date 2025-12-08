import 'package:flutter/material.dart';
import 'package:mobile_app/core/theme/app_theme.dart';
import 'package:mobile_app/core/constants/app_constants.dart';
import 'package:mobile_app/core/services/event_service.dart';
import 'package:mobile_app/core/utils/event_mapper.dart';
import 'package:mobile_app/features/events/presentation/screens/event_details_screen.dart';
import 'package:mobile_app/features/events/presentation/widgets/popular_event_card.dart';
import 'package:intl/intl.dart';
import 'package:cached_network_image/cached_network_image.dart';

class CategoryEventsScreen extends StatefulWidget {
  final String? categoryId;
  final String categoryName;
  final String? categoryImageUrl;
  final IconData categoryIcon; // Keep for fallback
  final Color categoryColor; // Keep for fallback

  const CategoryEventsScreen({
    super.key,
    this.categoryId,
    required this.categoryName,
    this.categoryImageUrl,
    required this.categoryIcon,
    required this.categoryColor,
  });

  @override
  State<CategoryEventsScreen> createState() => _CategoryEventsScreenState();
}

class _CategoryEventsScreenState extends State<CategoryEventsScreen> {
  final TextEditingController _searchController = TextEditingController();
  final ScrollController _scrollController = ScrollController();
  final EventService _eventService = EventService();
  List<Map<String, dynamic>> _allEvents = [];
  List<Map<String, dynamic>> _displayedEvents = [];
  String _searchQuery = '';
  bool _isLoading = false;
  bool _isInitialLoading = true;
  bool _hasMore = true;
  final int _itemsPerPage = 10;
  String? _error;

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
    if (widget.categoryId == null || widget.categoryId!.isEmpty || widget.categoryId!.startsWith('fallback-')) {
      setState(() {
        _isInitialLoading = false;
        _allEvents = [];
        _displayedEvents = [];
      });
      return;
    }

    setState(() {
      _isInitialLoading = true;
      _error = null;
    });

    try {
      print('📂 Loading events for category: ${widget.categoryId}');
      // Load first page of events
      final events = await _eventService.getEventsByCategory(
        widget.categoryId!,
        limit: _itemsPerPage * 2, // Load more initially for better UX
      );
      
      print('📊 Received ${events.length} events from API');

      // Map backend events to UI format
      final mappedEvents = events.map((event) {
        final city = event['location_city'] ?? '';
        final country = event['location_country'] ?? '';
        final location = city.isNotEmpty && country.isNotEmpty 
            ? '$city, $country' 
            : (city.isNotEmpty ? city : country);

        return {
          'id': event['id'] ?? '',
          'title': event['title'] ?? '',
          'image': event['cover_image_url'] ?? AppConstants.eventPlaceholderImage,
          'date': EventMapper.parseDateTime(event['start_date']),
          'venue': event['venue'] ?? '',
          'location': location,
          'description': event['description'] ?? '',
          'organizerName': event['organizer_name'] ?? 'Event Organizer',
          'organizerId': event['organizer_id'] ?? '',
          'endDate': EventMapper.parseDateTime(event['end_date']),
          'address': event['location_address'] ?? '',
          'city': city,
          'state': event['location_state'] ?? '',
          'country': country,
          'latitude': EventMapper.parseCoordinate(event['location_latitude']),
          'longitude': EventMapper.parseCoordinate(event['location_longitude']),
          'categoryName': event['category_name'] ?? widget.categoryName,
          'isBookmarked': event['is_bookmarked'] ?? false,
        };
      }).toList();

      setState(() {
        _allEvents = mappedEvents;
        _displayedEvents = mappedEvents.take(_itemsPerPage).toList();
        _hasMore = mappedEvents.length > _itemsPerPage;
        _isInitialLoading = false;
        // If no events found, ensure empty state is shown
        if (mappedEvents.isEmpty) {
          _hasMore = false;
        }
      });
    } catch (e) {
      print('❌ Error loading events: $e');
      String errorMessage = 'Failed to load events';
      
      // Handle timeout errors specifically
      if (e.toString().contains('timeout') || e.toString().contains('aborted')) {
        errorMessage = 'Request timed out. Please check your connection and try again.';
      } else if (e.toString().contains('SocketException') || e.toString().contains('Failed host lookup')) {
        errorMessage = 'Unable to connect to server. Please check your internet connection.';
      } else {
        errorMessage = e.toString().replaceAll('Exception: ', '');
      }
      
      setState(() {
        _error = errorMessage;
        _isInitialLoading = false;
        _allEvents = [];
        _displayedEvents = [];
      });
    }
  }

  void _onSearchChanged() {
    setState(() {
      _searchQuery = _searchController.text.toLowerCase();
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
    if (_isLoading || !_hasMore || _isInitialLoading) return;

    setState(() {
      _isLoading = true;
    });

    try {
      // If we have more events in _allEvents, use them first
      if (_allEvents.length > _displayedEvents.length) {
    // Filter events based on search query
    List<Map<String, dynamic>> filteredEvents = _allEvents;
    if (_searchQuery.isNotEmpty) {
      filteredEvents = _allEvents
          .where((event) =>
              event['title'].toString().toLowerCase().contains(_searchQuery) ||
              event['venue'].toString().toLowerCase().contains(_searchQuery) ||
              event['location'].toString().toLowerCase().contains(_searchQuery))
          .toList();
    }

    // Calculate pagination
        final startIndex = _displayedEvents.length;
    final endIndex = startIndex + _itemsPerPage;
    final newEvents = filteredEvents.length > startIndex
        ? filteredEvents.sublist(
            startIndex,
            endIndex > filteredEvents.length ? filteredEvents.length : endIndex,
          )
        : <Map<String, dynamic>>[];

    setState(() {
      _displayedEvents.addAll(newEvents);
      _hasMore = endIndex < filteredEvents.length;
      _isLoading = false;
    });
      } else {
        // Load more from API if we've exhausted cached events
        if (widget.categoryId != null && !widget.categoryId!.startsWith('fallback-')) {
          final events = await _eventService.getEventsByCategory(
            widget.categoryId!,
            limit: _itemsPerPage,
          );

          if (events.isEmpty) {
            setState(() {
              _hasMore = false;
              _isLoading = false;
            });
            return;
          }

          // Map backend events to UI format
          final mappedEvents = events.map((event) {
            final city = event['location_city'] ?? '';
            final country = event['location_country'] ?? '';
            final location = city.isNotEmpty && country.isNotEmpty 
                ? '$city, $country' 
                : (city.isNotEmpty ? city : country);

            return {
              'id': event['id'] ?? '',
              'title': event['title'] ?? '',
              'image': event['cover_image_url'] ?? AppConstants.eventPlaceholderImage,
              'date': EventMapper.parseDateTime(event['start_date']),
              'venue': event['venue'] ?? '',
              'location': location,
              'description': event['description'] ?? '',
              'organizerName': event['organizer_name'] ?? 'Event Organizer',
              'organizerId': event['organizer_id'] ?? '',
              'endDate': EventMapper.parseDateTime(event['end_date']),
              'address': event['location_address'] ?? '',
              'city': city,
              'state': event['location_state'] ?? '',
              'country': country,
              'latitude': EventMapper.parseCoordinate(event['location_latitude']),
              'longitude': EventMapper.parseCoordinate(event['location_longitude']),
              'categoryName': event['category_name'] ?? widget.categoryName,
              'isBookmarked': event['is_bookmarked'] ?? false,
            };
          }).toList();

          // Filter by search query if needed
          List<Map<String, dynamic>> filteredEvents = mappedEvents;
          if (_searchQuery.isNotEmpty) {
            filteredEvents = mappedEvents
                .where((event) =>
                    event['title'].toString().toLowerCase().contains(_searchQuery) ||
                    event['venue'].toString().toLowerCase().contains(_searchQuery) ||
                    event['location'].toString().toLowerCase().contains(_searchQuery))
                .toList();
          }

          setState(() {
            _allEvents.addAll(mappedEvents);
            _displayedEvents.addAll(filteredEvents);
            _hasMore = events.length >= _itemsPerPage;
            _isLoading = false;
          });
        } else {
          setState(() {
            _hasMore = false;
            _isLoading = false;
          });
        }
      }
    } catch (e) {
      setState(() {
        _error = e.toString();
        _isLoading = false;
      });
    }
  }

  // Build skeletal loader for event card
  Widget _buildEventSkeleton() {
    return Container(
      margin: const EdgeInsets.only(bottom: 16),
      decoration: BoxDecoration(
        color: AppTheme.surfaceColor,
        borderRadius: BorderRadius.circular(16),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Image skeleton
          Container(
            width: 120,
            height: 120,
            decoration: BoxDecoration(
              color: Colors.grey[300],
              borderRadius: const BorderRadius.only(
                topLeft: Radius.circular(16),
                bottomLeft: Radius.circular(16),
              ),
            ),
          ),
          const SizedBox(width: 16),
          // Content skeleton
          Expanded(
            child: Padding(
              padding: const EdgeInsets.symmetric(vertical: 12),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Container(
                    width: 100,
                    height: 12,
                    decoration: BoxDecoration(
                      color: Colors.grey[300],
                      borderRadius: BorderRadius.circular(4),
                    ),
                  ),
                  const SizedBox(height: 12),
                  Container(
                    width: double.infinity,
                    height: 16,
                    decoration: BoxDecoration(
                      color: Colors.grey[300],
                      borderRadius: BorderRadius.circular(4),
                    ),
                  ),
                  const SizedBox(height: 8),
                  Container(
                    width: 150,
                    height: 16,
                    decoration: BoxDecoration(
                      color: Colors.grey[300],
                      borderRadius: BorderRadius.circular(4),
                    ),
                  ),
                  const SizedBox(height: 12),
                  Container(
                    width: 120,
                    height: 12,
                    decoration: BoxDecoration(
                      color: Colors.grey[300],
                      borderRadius: BorderRadius.circular(4),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }

  Future<List<Map<String, dynamic>>> _getRecommendedEvents() async {
    try {
      final events = await _eventService.getRecommendedEvents(limit: 5);
      return events.map((event) {
        final city = event['location_city'] ?? '';
        final country = event['location_country'] ?? '';
        final location = city.isNotEmpty && country.isNotEmpty 
            ? '$city, $country' 
            : (city.isNotEmpty ? city : country);

        return {
          'id': event['id'] ?? '',
          'title': event['title'] ?? '',
          'image': event['cover_image_url'] ?? AppConstants.eventPlaceholderImage,
          'date': EventMapper.parseDateTime(event['start_date']),
          'venue': event['venue'] ?? '',
          'location': location,
          'description': event['description'] ?? '',
          'organizerName': event['organizer_name'] ?? 'Event Organizer',
          'organizerId': event['organizer_id'] ?? '',
          'endDate': EventMapper.parseDateTime(event['end_date']),
          'address': event['location_address'] ?? '',
          'city': city,
          'state': event['location_state'] ?? '',
          'country': country,
          'latitude': EventMapper.parseCoordinate(event['location_latitude']),
          'longitude': EventMapper.parseCoordinate(event['location_longitude']),
          'categoryName': event['category_name'] ?? widget.categoryName,
          'isBookmarked': event['is_bookmarked'] ?? false,
        };
      }).toList();
    } catch (e) {
      // Return empty list on error
      return [];
    }
  }

  String _formatDate(DateTime date) {
    final day = date.day;
    final suffix = _getDaySuffix(day);
    final weekday = DateFormat('EEE').format(date);
    final time = DateFormat('h:mm a').format(date);
    return '${day}$suffix $weekday - $time';
  }

  String _getDaySuffix(int day) {
    if (day >= 11 && day <= 13) {
      return 'th';
    }
    switch (day % 10) {
      case 1:
        return 'st';
      case 2:
        return 'nd';
      case 3:
        return 'rd';
      default:
        return 'th';
    }
  }

  @override
  Widget build(BuildContext context) {

    return Scaffold(
      backgroundColor: Colors.white,
      body: CustomScrollView(
        controller: _scrollController,
        slivers: [
          // Header with background image
          SliverAppBar(
            expandedHeight: 200,
            pinned: true,
            backgroundColor: widget.categoryColor,
            leading: IconButton(
              icon: const Icon(Icons.arrow_back),
              color: Colors.white,
              onPressed: () => Navigator.pop(context),
            ),
            leadingWidth: 48,
            flexibleSpace: FlexibleSpaceBar(
              title: Text(
                widget.categoryName,
                style: AppTheme.heading2.copyWith(
                  color: Colors.white,
                  fontWeight: FontWeight.bold,
                ),
              ),
              titlePadding: const EdgeInsets.only(left: 56, bottom: 16),
              background: Stack(
                fit: StackFit.expand,
                children: [
                  // Category image or gradient fallback
                  if (widget.categoryImageUrl != null && 
                      widget.categoryImageUrl!.isNotEmpty && 
                      widget.categoryImageUrl!.trim().isNotEmpty)
                    CachedNetworkImage(
                      imageUrl: widget.categoryImageUrl!.trim(),
                      fit: BoxFit.cover,
                      placeholder: (context, url) => Container(
                        decoration: BoxDecoration(
                          gradient: LinearGradient(
                            begin: Alignment.topCenter,
                            end: Alignment.bottomCenter,
                            colors: [
                              widget.categoryColor,
                              widget.categoryColor.withOpacity(0.8),
                            ],
                          ),
                        ),
                        child: Icon(
                          widget.categoryIcon,
                          size: 64,
                          color: Colors.white.withOpacity(0.3),
                        ),
                      ),
                      errorWidget: (context, url, error) => Container(
                        decoration: BoxDecoration(
                          gradient: LinearGradient(
                            begin: Alignment.topCenter,
                            end: Alignment.bottomCenter,
                            colors: [
                              widget.categoryColor,
                              widget.categoryColor.withOpacity(0.8),
                            ],
                          ),
                        ),
                        child: Icon(
                          widget.categoryIcon,
                          size: 64,
                          color: Colors.white.withOpacity(0.3),
                        ),
                      ),
                    )
                  else
                    Container(
                      decoration: BoxDecoration(
                        gradient: LinearGradient(
                          begin: Alignment.topCenter,
                          end: Alignment.bottomCenter,
                          colors: [
                            widget.categoryColor,
                            widget.categoryColor.withOpacity(0.8),
                          ],
                        ),
                      ),
                      child: Icon(
                        widget.categoryIcon,
                        size: 64,
                        color: Colors.white.withOpacity(0.3),
                      ),
                    ),
                  // Dark overlay for better text visibility
                  Container(
                    decoration: BoxDecoration(
                      gradient: LinearGradient(
                        begin: Alignment.topCenter,
                        end: Alignment.bottomCenter,
                        colors: [
                          Colors.transparent,
                          Colors.black.withOpacity(0.4),
                        ],
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),

          // Search Bar
          SliverToBoxAdapter(
            child: Padding(
              padding: const EdgeInsets.all(16),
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
                      child: TextField(
                        controller: _searchController,
                        style: AppTheme.bodyMedium.copyWith(
                          color: AppTheme.textPrimary,
                        ),
                        decoration: InputDecoration(
                          hintText: 'Search events...',
                          border: InputBorder.none,
                          enabledBorder: InputBorder.none,
                          focusedBorder: InputBorder.none,
                          disabledBorder: InputBorder.none,
                          hintStyle: AppTheme.bodyMedium.copyWith(
                            color: AppTheme.textPrimary.withOpacity(0.5),
                          ),
                          contentPadding: EdgeInsets.zero,
                          isDense: true,
                        ),
                        textInputAction: TextInputAction.search,
                        keyboardType: TextInputType.text,
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),

          // Events List
          _isInitialLoading
              ? SliverList(
                  delegate: SliverChildBuilderDelegate(
                    (context, index) {
                      return Padding(
                        padding: const EdgeInsets.symmetric(horizontal: 16),
                        child: _buildEventSkeleton(),
                      );
                    },
                    childCount: 5, // Show 5 skeleton loaders
                  ),
                )
              : _error != null
                  ? SliverToBoxAdapter(
                      child: Padding(
                        padding: const EdgeInsets.all(32),
                        child: Center(
                          child: Column(
                            children: [
                              Icon(
                                Icons.error_outline,
                                size: 64,
                                color: AppTheme.errorColor.withOpacity(0.5),
                              ),
                              const SizedBox(height: 16),
                              Text(
                                'Failed to load events',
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
                                onPressed: () {
                                  _loadInitialEvents();
                                },
                                child: const Text('Retry'),
                              ),
                            ],
                          ),
                        ),
                      ),
                    )
                  : _displayedEvents.isEmpty && !_isInitialLoading
                      ? SliverToBoxAdapter(
                          child: Padding(
                            padding: const EdgeInsets.all(32),
                            child: Center(
                              child: Column(
                                mainAxisAlignment: MainAxisAlignment.center,
                                children: [
                                  Icon(
                                    Icons.event_busy,
                                    size: 64,
                                    color: AppTheme.textSecondary.withOpacity(0.5),
                                  ),
                                  const SizedBox(height: 16),
                                  Text(
                                    'No events found',
                                    style: AppTheme.bodyLarge.copyWith(
                                      color: AppTheme.textSecondary,
                                      fontWeight: FontWeight.w600,
                                    ),
                                  ),
                                  const SizedBox(height: 8),
                                  Text(
                                    _searchQuery.isNotEmpty
                                        ? 'Try a different search term'
                                        : 'No events available in this category yet',
                                    style: AppTheme.bodyMedium.copyWith(
                                      color: AppTheme.textSecondary.withOpacity(0.7),
                                    ),
                                    textAlign: TextAlign.center,
                                  ),
                                  if (_searchQuery.isNotEmpty) ...[
                                    const SizedBox(height: 16),
                                    TextButton(
                                      onPressed: () {
                                        _searchController.clear();
                                        setState(() {
                                          _searchQuery = '';
                                          _displayedEvents = [];
                                          _hasMore = true;
                                        });
                                        _loadMoreEvents();
                                      },
                                      child: const Text('Clear search'),
                                    ),
                                  ],
                                ],
                              ),
                            ),
                          ),
                        )
                      : SliverList(
            delegate: SliverChildBuilderDelegate(
              (context, index) {
                if (index < _displayedEvents.length) {
                  return Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 16),
                    child: _buildEventCard(context, _displayedEvents[index]),
                  );
                } else if (index == _displayedEvents.length) {
                  // Loading indicator at the bottom
                  if (_isLoading) {
                                  return Padding(
                                    padding: const EdgeInsets.all(16),
                      child: Center(
                                      child: _buildEventSkeleton(),
                      ),
                    );
                  } else if (!_hasMore && _displayedEvents.isNotEmpty) {
                    return Padding(
                      padding: const EdgeInsets.all(16),
                      child: Center(
                        child: Text(
                          'No more events to load',
                                        style: AppTheme.bodyMedium.copyWith(
                                          color: AppTheme.textSecondary,
                                        ),
                        ),
                      ),
                    );
                  }
                }
                return const SizedBox.shrink();
              },
              childCount: _displayedEvents.length + (_isLoading || (!_hasMore && _displayedEvents.isNotEmpty) ? 1 : 0),
            ),
          ),

          // Recommended Section
          FutureBuilder<List<Map<String, dynamic>>>(
            future: _getRecommendedEvents(),
            builder: (context, snapshot) {
              if (snapshot.connectionState == ConnectionState.waiting) {
                return SliverToBoxAdapter(
                  child: Padding(
                    padding: const EdgeInsets.all(16),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const SizedBox(height: 16),
                        Text(
                          'See Recommended Events',
                          style: AppTheme.heading3.copyWith(
                            fontWeight: FontWeight.bold,
                            color: AppTheme.textPrimary,
                          ),
                        ),
                        const SizedBox(height: 16),
                        SizedBox(
                          height: 200,
                          child: ListView.builder(
                            scrollDirection: Axis.horizontal,
                            itemCount: 3,
                            itemBuilder: (context, index) {
                              return Container(
                                width: 160,
                                margin: const EdgeInsets.only(right: 16),
                                decoration: BoxDecoration(
                                  color: Colors.grey[300],
                                  borderRadius: BorderRadius.circular(16),
                                ),
                              );
                            },
                          ),
                        ),
                      ],
                    ),
                  ),
                );
              }

              final recommendedEvents = snapshot.data ?? [];
              if (recommendedEvents.isEmpty) {
                return const SliverToBoxAdapter(child: SizedBox.shrink());
              }

              return SliverToBoxAdapter(
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const SizedBox(height: 16),
                      Text(
                        'See Recommended Events',
                        style: AppTheme.heading3.copyWith(
                          fontWeight: FontWeight.bold,
                          color: AppTheme.textPrimary,
                        ),
                      ),
                      const SizedBox(height: 16),
                      SizedBox(
                        height: 200,
                        child: ListView.builder(
                          scrollDirection: Axis.horizontal,
                          itemCount: recommendedEvents.length,
                          itemBuilder: (context, index) {
                            final event = recommendedEvents[index];
                            return PopularEventCard(
                              id: event['id'] as String,
                              title: event['title'] as String,
                              coverImageUrl: event['image'] as String,
                              location: event['location'] as String?,
                              onTap: () {
                                Navigator.push(
                                  context,
                                  MaterialPageRoute(
                                    builder: (context) => EventDetailsScreen(
                                      eventId: event['id'] as String,
                                      title: event['title'] as String,
                                      coverImageUrl: event['image'] as String,
                                      startDate: event['date'] as DateTime,
                                      endDate: event['endDate'] as DateTime? ?? (event['date'] as DateTime).add(const Duration(hours: 4)),
                                      venue: event['venue'] as String,
                                      address: event['address'] as String? ?? '',
                                      city: event['city'] as String? ?? '',
                                      state: event['state'] as String? ?? '',
                                      country: event['country'] as String? ?? '',
                                      latitude: event['latitude'] as double?,
                                      longitude: event['longitude'] as double?,
                                      organizerId: event['organizerId'] as String? ?? '',
                                      organizerName: event['organizerName'] as String? ?? 'Event Organizer',
                                      categoryName: event['categoryName'] as String? ?? widget.categoryName,
                                      description: event['description'] as String? ?? '',
                                      isBookmarked: event['isBookmarked'] as bool? ?? false,
                                    ),
                                  ),
                                );
                              },
                            );
                          },
                        ),
                      ),
                    ],
                  ),
                ),
              );
            },
          ),
        ],
      ),
    );
  }

  Widget _buildEventCard(BuildContext context, Map<String, dynamic> event) {
    final date = event['date'] as DateTime;
    final formattedDate = _formatDate(date);

    return GestureDetector(
      onTap: () {
        Navigator.push(
          context,
          MaterialPageRoute(
            builder: (context) => EventDetailsScreen(
              eventId: event['id'] as String,
              title: event['title'] as String,
              coverImageUrl: event['image'] as String,
              startDate: event['date'] as DateTime,
                                    endDate: event['endDate'] as DateTime? ?? (event['date'] as DateTime).add(const Duration(hours: 4)),
              venue: event['venue'] as String,
                                    address: event['address'] as String? ?? '',
                                    city: event['city'] as String? ?? '',
                                    state: event['state'] as String? ?? '',
                                    country: event['country'] as String? ?? '',
                                    latitude: event['latitude'] as double?,
                                    longitude: event['longitude'] as double?,
                                    organizerId: event['organizerId'] as String? ?? '',
                                    organizerName: event['organizerName'] as String? ?? 'Event Organizer',
                                    categoryName: event['categoryName'] as String? ?? widget.categoryName,
                                    description: event['description'] as String? ?? '',
                                    isBookmarked: event['isBookmarked'] as bool? ?? false,
            ),
          ),
        );
      },
      child: Container(
        margin: const EdgeInsets.only(bottom: 16),
        decoration: BoxDecoration(
          color: AppTheme.surfaceColor,
          borderRadius: BorderRadius.circular(16),
        ),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // Event Image
            ClipRRect(
              borderRadius: const BorderRadius.only(
                topLeft: Radius.circular(16),
                bottomLeft: Radius.circular(16),
              ),
              child: (event['image'] != null && (event['image'] as String).isNotEmpty)
                  ? CachedNetworkImage(
                      imageUrl: event['image'] as String,
                      width: 120,
                      height: 120,
                      fit: BoxFit.cover,
                placeholder: (context, url) => Container(
                  width: 120,
                  height: 120,
                  color: AppTheme.borderColor,
                  child: const Center(
                    child: CircularProgressIndicator(),
                  ),
                ),
                errorWidget: (context, url, error) => Container(
                  width: 120,
                  height: 120,
                  color: AppTheme.borderColor,
                  child: const Icon(Icons.image_not_supported),
                ),
              )
                  : CachedNetworkImage(
                      imageUrl: AppConstants.eventPlaceholderImage,
                      width: 120,
                      height: 120,
                      fit: BoxFit.cover,
                      placeholder: (context, url) => Container(
                        width: 120,
                        height: 120,
                        color: AppTheme.borderColor,
                        child: const Center(
                          child: CircularProgressIndicator(),
                        ),
                      ),
                      errorWidget: (context, url, error) => Container(
                        width: 120,
                        height: 120,
                        color: AppTheme.borderColor,
                        child: const Icon(Icons.image_not_supported),
                      ),
                    ),
            ),
            const SizedBox(width: 16),

            // Event Details
            Expanded(
              child: Padding(
                padding: const EdgeInsets.symmetric(vertical: 12),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    // Date/Time
                    Text(
                      formattedDate,
                      style: AppTheme.bodySmall.copyWith(
                        color: AppTheme.primaryColor,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    const SizedBox(height: 8),

                    // Event Title
                    Text(
                      event['title'] as String,
                      style: AppTheme.bodyLarge.copyWith(
                        color: AppTheme.textPrimary,
                        fontWeight: FontWeight.w500,
                      ),
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                    ),
                    const SizedBox(height: 8),

                    // Location
                    if (event['location'] != null)
                      Row(
                        children: [
                          Icon(
                            Icons.location_on,
                            size: 14,
                            color: AppTheme.textSecondary,
                          ),
                          const SizedBox(width: 4),
                          Expanded(
                            child: Text(
                              event['location'] as String,
                              style: AppTheme.bodySmall.copyWith(
                                color: AppTheme.textSecondary,
                              ),
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                            ),
                          ),
                        ],
                      ),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

}

